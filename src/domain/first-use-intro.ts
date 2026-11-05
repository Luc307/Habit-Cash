type ReplayKey = { key: string; repeat?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };

export function shouldReplayIntroduction(event: ReplayKey, editing: boolean): boolean {
  return event.key === '6' && !editing && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}
