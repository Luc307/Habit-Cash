import { router } from 'expo-router';
import { Button, Copy, Divider, Heading, Screen } from '../components/ui';
import { useStore } from '../data/store';
import { activeRun, replay, startRun } from '../domain/model';
export default function Rules() {
  const { state, now, busy, act } = useStore();
  const active = state && activeRun(state), live = active && replay(state!, now)[active.id].ended === null;
  return <Screen back title="The rules."><Divider /><Heading>A fictional habit index.</Heading><Copy>No monetary value. No investment. No judgment of your worth.</Copy><Copy>Start: $100.00.</Copy><Copy>Stock falls $0.50 per real hour, including offline and while you sleep. No background service is needed.</Copy><Copy>A valid habit or task completion adds up to $6.00. All runs share one daily limit of $24.00. Additional actions are still tracked.</Copy><Copy>At $0.00 the run ends. Without completions, that takes 200 hours. Later actions cannot revive it. Review your history, then start a new run for free.</Copy><Copy>New habits and changes take effect tomorrow after your first run starts. Free days are neutral. Tasks can be completed once, even before their due date.</Copy><Copy>Undo is available today in the active run. It recalculates later gains and may end the run earlier.</Copy><Copy small>Planning and budgets use {state?.zone || 'your device’s time zone at setup'}. Travel does not reset a day. Device time is not tamper-proof. Rules v1 are frozen for each run.</Copy><Divider />
    {!live && <><Copy>Your history stays. No time loss starts before your tap.</Copy><Button selected disabled={busy} onPress={async () => { if (await act((s, at) => startRun(s, at))) router.replace('/'); }}>Start run</Button></>}
    <Button quiet onPress={() => router.replace('/')}>{live ? 'Back to Home' : 'Keep tracking without a run'}</Button>
  </Screen>;
}
