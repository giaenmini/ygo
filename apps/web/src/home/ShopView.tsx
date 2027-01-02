interface ShopViewProps {
  customDeckCount: number;
  onBack: () => void;
  onOpenProfile: () => void;
  onOpenDecks: () => void;
}

export function ShopView({ onBack }: ShopViewProps) {
  return (
    <div className="ah-subview sh-root">
      <div className="ah-subview-bar">
        <button type="button" className="ah-btn ah-btn-ghost" onClick={onBack}>
          ← Sảnh
        </button>
        <div className="ah-subview-head">
          <h2 className="ah-subview-title">Cửa Hàng Đấu Trường</h2>
        </div>
      </div>
      <div style={{ flex: 1, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 10, minHeight: '60vh', textAlign: 'center', padding: 24 }}>
        <strong style={{ fontSize: 30, color: '#e8d6a4' }}>Sắp ra mắt</strong>
        <span style={{ color: '#a5afc4' }}>Cửa hàng chưa mở. Vàng và Kim Cương của bạn vẫn được giữ.</span>
      </div>
    </div>
  );
}
