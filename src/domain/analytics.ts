export const analyticsConsentVersion = 1;
export const analyticsNames = [
  'app_open', 'intro_open', 'intro_step_1', 'intro_step_2', 'intro_step_3', 'intro_step_4', 'intro_step_5', 'intro_complete',
  'objective_step_name', 'objective_step_type', 'objective_step_category', 'objective_step_schedule', 'objective_step_impact',
  'objective_editor_open', 'objective_created', 'check_in_saved',
  'action_rejected', 'local_save_failed', 'local_load_failed',
  'community_open', 'community_created', 'community_joined', 'community_started',
  'competitive_open', 'ranked_queued', 'ranked_evidence_saved', 'multiplayer_action_failed',
] as const;
export type AnalyticsName = typeof analyticsNames[number];
export type AnalyticsEvent = {
  id: string;
  name: AnalyticsName;
  at: number;
  platform: 'web' | 'ios' | 'android';
  version: string;
};
