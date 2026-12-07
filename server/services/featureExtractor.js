/**
 * FeatureExtractor — Transforms raw interaction events into the 11 numerical
 * features expected by the AttentionModel ensemble.
 */

export class FeatureExtractor {
  constructor(windowSeconds = 30) {
    this.windowSeconds = windowSeconds;
  }

  /**
   * Extract 11 numerical features from raw interaction events + optional context.
   * Supports both frontend shape ({ type, data, timestamp }) and DB shape
   * ({ eventType, eventData, timestamp } / { event_type, event_data }).
   */
  extractFeatures(events = [], context = {}) {
    const mouseEvents = [];
    const scrollEvents = [];
    const clickEvents = [];
    const focusEvents = [];
    const idleEvents = [];
    const timestamps = [];

    for (const event of events) {
      if (!event) continue;
      const eventType = event.type || event.eventType || event.event_type || '';
      let eventData = event.data ?? event.eventData ?? event.event_data ?? {};

      if (typeof eventData === 'string') {
        try {
          eventData = JSON.parse(eventData);
        } catch {
          eventData = {};
        }
      }

      if (event.timestamp) {
        const ts = new Date(event.timestamp).getTime();
        if (!Number.isNaN(ts)) timestamps.push(ts);
      }

      switch (eventType) {
        case 'mouse_move':
          mouseEvents.push(eventData);
          break;
        case 'scroll':
          scrollEvents.push(eventData);
          break;
        case 'click':
          clickEvents.push(eventData);
          break;
        case 'focus_change':
          focusEvents.push(eventData);
          break;
        case 'idle_change':
          idleEvents.push(eventData);
          break;
        default:
          break;
      }
    }

    const mouse = this.#mouseFeatures(mouseEvents);
    const scroll = this.#scrollFeatures(scrollEvents, context);
    const clicks = this.#clickFeatures(clickEvents);
    const focus = this.#focusFeatures(focusEvents, context);
    const idle = this.#idleFeatures(idleEvents, context);
    const temporal = this.#temporalFeatures(events, timestamps, scroll, idle, context);

    return {
      ...mouse,
      ...scroll,
      ...clicks,
      ...focus,
      ...idle,
      ...temporal,
    };
  }

  #mouseFeatures(mouseEvents) {
    if (mouseEvents.length === 0) {
      return {
        mouse_speed_avg: 0,
        mouse_speed_std: 0,
        mouse_distance: 0,
      };
    }

    const velocities = mouseEvents.map((e) => Number(e.velocity) || 0);
    const totalDistance = Number(mouseEvents[mouseEvents.length - 1]?.totalDistance) || 0;

    const avgSpeed = velocities.reduce((a, b) => a + b, 0) / velocities.length;
    let stdSpeed = 0;
    if (velocities.length > 1) {
      const variance =
        velocities.reduce((sum, v) => sum + (v - avgSpeed) ** 2, 0) / velocities.length;
      stdSpeed = Math.sqrt(variance);
    }

    return {
      mouse_speed_avg: round(avgSpeed * 1000, 2),
      mouse_speed_std: round(stdSpeed * 1000, 2),
      mouse_distance: round(totalDistance, 2),
    };
  }

  #scrollFeatures(scrollEvents, context) {
    if (scrollEvents.length === 0) {
      return {
        scroll_speed_avg: 0,
        scroll_depth: round(Number(context.maxScrollDepth) || 0, 2),
        scroll_direction_changes: 0,
      };
    }

    const speeds = scrollEvents.map((e) => Number(e.speed) || 0);
    const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
    const maxDepth = Math.max(
      Number(context.maxScrollDepth) || 0,
      ...scrollEvents.map((e) => Number(e.maxDepth ?? e.percent) || 0)
    );
    const directionChanges =
      Number(scrollEvents[scrollEvents.length - 1]?.directionChanges) || 0;

    return {
      scroll_speed_avg: round(avgSpeed * 1000, 2),
      scroll_depth: round(maxDepth, 2),
      scroll_direction_changes: directionChanges,
    };
  }

  #clickFeatures(clickEvents) {
    return {
      click_count: clickEvents.length,
    };
  }

  #focusFeatures(focusEvents, context) {
    const blurCount = focusEvents.filter((e) => e.isFocused === false).length;
    const extraBlur = context.isFocused === false && blurCount === 0 ? 1 : 0;
    return {
      focus_changes: blurCount + extraBlur,
    };
  }

  #idleFeatures(idleEvents, context) {
    const idleStarts = idleEvents.filter((e) => Boolean(e.isIdle));
    const totalTime = Math.max(this.windowSeconds, 30);

    let estimatedIdleTime = idleStarts.length * 10;
    if (typeof context.idleSeconds === 'number' && context.idleSeconds > 0) {
      estimatedIdleTime = Math.max(estimatedIdleTime, context.idleSeconds);
    }

    const ratio = Math.min(estimatedIdleTime / totalTime, 1.0);
    return {
      idle_time_ratio: round(ratio, 4),
    };
  }

  #temporalFeatures(events, timestamps, scroll, idle, context) {
    if (events.length === 0 && !context.elapsedSeconds) {
      return {
        time_on_page: 0,
        reading_speed: 0,
      };
    }

    let timeOnPage = Number(context.elapsedSeconds) || 0;
    if (timeOnPage <= 0) {
      if (timestamps.length >= 2) {
        const minTs = Math.min(...timestamps);
        const maxTs = Math.max(...timestamps);
        timeOnPage = Math.max((maxTs - minTs) / 1000, events.length * 0.5);
      } else {
        timeOnPage = events.length * 0.5;
      }
    }

    // Deterministic reading speed estimate (words/min) derived from active focus & scroll steadiness
    const activeFactor = Math.max(0, 1 - idle.idle_time_ratio);
    const scrollPenalty = scroll.scroll_speed_avg > 180 ? 0.5 : 1.0;
    const baseSpeed = events.length > 0 ? 120 + activeFactor * 120 * scrollPenalty : 0;

    return {
      time_on_page: round(timeOnPage, 2),
      reading_speed: round(baseSpeed, 2),
    };
  }
}

function round(val, decimals) {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}
