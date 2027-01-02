import { formatCurrency } from './economyRegistry';
import { useEconomy } from './economyStore';
import './economy.css';

function GoldIcon() {
  return (
    <svg className="ec-icon" viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8"
        fill="#c2a061"
        stroke="#f0dfa9"
        strokeWidth="1.5"
      />
      <polygon
        points="9.2,5.5 14.8,5.5 18.5,9.2 18.5,14.8 14.8,18.5 9.2,18.5 5.5,14.8 5.5,9.2"
        fill="#8e6f35"
        stroke="#e8d6a4"
        strokeWidth="0.9"
      />
      <polygon points="12,8 15,12 12,16 9,12" fill="#f5e7bf" />
    </svg>
  );
}

function DiamondIcon() {
  return (
    <svg className="ec-icon" viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="12,2 21,12 12,22 3,12"
        fill="#6b9ec0"
        stroke="#c9e2f2"
        strokeWidth="1.5"
      />
      <polygon points="12,2 21,12 12,12" fill="#89b8d4" />
      <polygon points="12,12 3,12 12,22" fill="#4f7c9b" />
      <polygon points="12,6.5 16,12 12,17.5 8,12" fill="#d9edf8" />
    </svg>
  );
}

export function CurrencyBar({ variant = 'lobby' }: { variant?: 'lobby' | 'compact'; onOpenShop?: () => void }) {
  const economy = useEconomy();

  return (
    <div className={`ec-bar ${variant === 'compact' ? 'ec-bar--compact' : 'ec-bar--lobby'}`}>
      <div className="ec-pill ec-pill--gold" style={{ cursor: 'default' }} title="Vàng">
        <GoldIcon />
        <span className="ec-val">{formatCurrency(economy.gold)}</span>
      </div>
      <div className="ec-pill ec-pill--diamond" style={{ cursor: 'default' }} title="Kim Cương">
        <DiamondIcon />
        <span className="ec-val">{formatCurrency(economy.diamonds)}</span>
      </div>
    </div>
  );
}
