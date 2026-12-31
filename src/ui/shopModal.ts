import {
  BUILDING_SKINS,
  DEATH_EFFECTS,
  saveShopProfile,
  SKINS,
  type BuildingSkinId,
  type DeathEffectId,
  type ShopProfile,
  type SkinId,
} from '../config/defaults';

export class ShopModal {
  private readonly modalEl: HTMLElement;
  private readonly balanceEl: HTMLElement;
  private readonly skinsGridEl: HTMLElement;
  private readonly effectsGridEl: HTMLElement;
  private readonly buildingsGridEl: HTMLElement;

  private profile: ShopProfile;
  private readonly onChange: (next: ShopProfile) => void;

  constructor(profile: ShopProfile, onChange: (next: ShopProfile) => void) {
    this.profile = { ...profile };
    this.onChange = onChange;

    this.modalEl = document.getElementById('shop-modal')!;
    this.balanceEl = document.getElementById('shop-coin-balance')!;
    this.skinsGridEl = document.getElementById('shop-skins-grid')!;
    this.effectsGridEl = document.getElementById('shop-effects-grid')!;
    this.buildingsGridEl = document.getElementById('shop-buildings-grid')!;

    document.getElementById('btn-close-shop')?.addEventListener('click', () => this.close());
    document.getElementById('btn-done-shop')?.addEventListener('click', () => this.close());

    this.render();
  }

  sync(profile: ShopProfile): void {
    this.profile = { ...profile };
    this.render();
  }

  open(): void {
    this.render();
    this.modalEl.classList.remove('hidden');
  }

  close(): void {
    this.modalEl.classList.add('hidden');
  }

  isOpen(): boolean {
    return !this.modalEl.classList.contains('hidden');
  }

  private buyOrEquipSkin(id: SkinId, price: number): void {
    const owned = this.profile.ownedSkins.includes(id);
    if (!owned) {
      if (this.profile.totalCoins < price) return;
      this.profile = {
        ...this.profile,
        totalCoins: this.profile.totalCoins - price,
        ownedSkins: [...this.profile.ownedSkins, id],
        equippedSkin: id,
      };
    } else {
      this.profile = {
        ...this.profile,
        equippedSkin: id,
      };
    }
    saveShopProfile(this.profile);
    this.render();
    this.onChange({ ...this.profile });
  }

  private buyOrEquipEffect(id: DeathEffectId, price: number): void {
    const owned = this.profile.ownedEffects.includes(id);
    if (!owned) {
      if (this.profile.totalCoins < price) return;
      this.profile = {
        ...this.profile,
        totalCoins: this.profile.totalCoins - price,
        ownedEffects: [...this.profile.ownedEffects, id],
        equippedEffect: id,
      };
    } else {
      this.profile = {
        ...this.profile,
        equippedEffect: id,
      };
    }
    saveShopProfile(this.profile);
    this.render();
    this.onChange({ ...this.profile });
  }

  private buyBuilding(id: BuildingSkinId, price: number): void {
    if (this.profile.ownedBuildings.includes(id)) return;
    if (this.profile.totalCoins < price) return;
    this.profile = {
      ...this.profile,
      totalCoins: this.profile.totalCoins - price,
      ownedBuildings: [...this.profile.ownedBuildings, id],
    };
    saveShopProfile(this.profile);
    this.render();
    this.onChange({ ...this.profile });
  }

  private render(): void {
    this.balanceEl.textContent = `● ${this.profile.totalCoins.toLocaleString()}`;

    this.skinsGridEl.innerHTML = '';
    for (const skin of SKINS) {
      const owned = this.profile.ownedSkins.includes(skin.id);
      const equipped = this.profile.equippedSkin === skin.id;
      const canAfford = this.profile.totalCoins >= skin.price;

      const card = document.createElement('div');
      card.className = `shop-item ${equipped ? 'equipped' : ''}`;

      const swatch = document.createElement('div');
      swatch.className = 'shop-swatch';
      swatch.style.background = `linear-gradient(135deg, ${skin.previewHex}, #${skin.cap
        .toString(16)
        .padStart(6, '0')})`;

      const info = document.createElement('div');
      info.className = 'shop-item-info';
      const title = document.createElement('strong');
      title.textContent = skin.name;
      const sub = document.createElement('span');
      sub.textContent = owned ? (equipped ? 'Active Skin' : 'Owned') : `${skin.price.toLocaleString()} coins`;
      info.append(title, sub);

      const btn = document.createElement('button');
      btn.className = equipped ? 'shop-btn active' : owned ? 'shop-btn' : 'shop-btn buy';
      btn.textContent = equipped ? 'Equipped' : owned ? 'Equip' : `Buy ● ${skin.price.toLocaleString()}`;
      btn.disabled = equipped || (!owned && !canAfford);
      btn.addEventListener('click', () => this.buyOrEquipSkin(skin.id, skin.price));

      card.append(swatch, info, btn);
      this.skinsGridEl.appendChild(card);
    }

    this.effectsGridEl.innerHTML = '';
    for (const eff of DEATH_EFFECTS) {
      const owned = this.profile.ownedEffects.includes(eff.id);
      const equipped = this.profile.equippedEffect === eff.id;
      const canAfford = this.profile.totalCoins >= eff.price;

      const card = document.createElement('div');
      card.className = `shop-item ${equipped ? 'equipped' : ''}`;

      const swatch = document.createElement('div');
      swatch.className = 'shop-swatch fx';
      const c1 = `#${eff.colors[0].toString(16).padStart(6, '0')}`;
      const c2 = `#${eff.colors[1].toString(16).padStart(6, '0')}`;
      swatch.style.background = `radial-gradient(circle at 35% 35%, ${c2}, ${c1})`;

      const info = document.createElement('div');
      info.className = 'shop-item-info';
      const title = document.createElement('strong');
      title.textContent = eff.name;
      const sub = document.createElement('span');
      sub.textContent = owned ? (equipped ? 'Active Effect' : 'Owned') : `${eff.price.toLocaleString()} coins`;
      info.append(title, sub);

      const btn = document.createElement('button');
      btn.className = equipped ? 'shop-btn active' : owned ? 'shop-btn' : 'shop-btn buy';
      btn.textContent = equipped ? 'Equipped' : owned ? 'Equip' : `Buy ● ${eff.price.toLocaleString()}`;
      btn.disabled = equipped || (!owned && !canAfford);
      btn.addEventListener('click', () => this.buyOrEquipEffect(eff.id, eff.price));

      card.append(swatch, info, btn);
      this.effectsGridEl.appendChild(card);
    }

    this.buildingsGridEl.innerHTML = '';
    for (const b of BUILDING_SKINS) {
      const owned = this.profile.ownedBuildings.includes(b.id);
      const canAfford = this.profile.totalCoins >= b.price;

      const card = document.createElement('div');
      card.className = `shop-item ${owned ? 'equipped' : ''}`;

      const swatch = document.createElement('div');
      swatch.className = 'shop-swatch';
      swatch.style.background = `linear-gradient(135deg, ${b.previewFrom}, ${b.previewTo})`;

      const info = document.createElement('div');
      info.className = 'shop-item-info';
      const title = document.createElement('strong');
      title.textContent = b.name;
      const sub = document.createElement('span');
      sub.textContent = owned ? 'In Random City Rotation' : b.description;
      info.append(title, sub);

      const btn = document.createElement('button');
      btn.className = owned ? 'shop-btn active' : 'shop-btn buy';
      btn.textContent = owned ? 'Unlocked' : `Buy ● ${b.price.toLocaleString()}`;
      btn.disabled = owned || !canAfford;
      btn.addEventListener('click', () => this.buyBuilding(b.id, b.price));

      card.append(swatch, info, btn);
      this.buildingsGridEl.appendChild(card);
    }
  }
}
