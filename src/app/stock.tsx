import { Screen } from '../components/ui';
import { StockChart } from '../components/stock-chart';

export default function Stock() {
  return <Screen title="Stock chart" back>
    <StockChart showMilestones />
  </Screen>;
}
