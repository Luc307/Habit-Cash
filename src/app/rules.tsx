import { router } from 'expo-router';
import { Button, Copy, Divider, Heading, Screen } from '../components/ui';
import { useStore } from '../data/store';
import { activeRun, replay, startRun } from '../domain/model';
export default function Rules() {
  const { state, now, busy, act } = useStore();
  const active = state && activeRun(state), live = active && replay(state!, now)[active.id].ended === null;
  return <Screen back title="The rules."><Divider /><Heading>A fictional habit index.</Heading><Copy>No monetary value. No investment. No judgment of your worth.</Copy><Copy>Start: $100.00.</Copy><Copy>Each hour loses 1% of its starting value, distributed unevenly across that hour. A full day without completions loses about 21.4%, including offline time.</Copy><Copy>Easy adds 5%, Medium 12%, and Hard 20% of your stock value immediately before completion. Rewards compound: two Easy completions turn $100 into $110.25 before time loss. There is no daily gain limit.</Copy><Copy>The run ends when its value rounds to $0.00. Later actions cannot revive it. Review your history, then start a new run for free.</Copy><Copy>New habits and edits apply immediately, including today. Free days are neutral. Tasks can be completed once, even before their due date.</Copy><Copy>Use the arrows on Home to review past days or preview upcoming habits. Today and past days can be checked or unchecked. Future days are read-only. Past completions are recorded at the end of their day using their original difficulty and the stock value at that time. Changes recalculate stock, charts and streaks; ended runs stay ended.</Copy><Copy small>Planning uses {state?.zone || 'your device’s time zone at setup'}. Travel does not reset a day. Device time is not tamper-proof. Rules v3. Previously recorded fixed rewards stay fixed. Existing completed runs retain their original rules.</Copy><Divider />
    {!live && <><Copy>Your history stays. No time loss starts before your tap.</Copy><Button selected disabled={busy} onPress={async () => { if (await act((s, at) => startRun(s, at))) router.replace('/'); }}>Start run</Button></>}
    <Button quiet onPress={() => router.replace('/')}>{live ? 'Back to Home' : 'Keep tracking without a run'}</Button>
  </Screen>;
}
