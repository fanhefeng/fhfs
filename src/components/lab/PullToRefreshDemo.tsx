"use client";

import { useEffect, useId, useRef, useState } from "react";
import { mountPullToRefresh } from "@/lib/client/pullToRefresh";
import { StudyPanel } from "./StudyPanel";
import styles from "./pullToRefresh.module.css";

const categories = [
  { key: "all" },
  { key: "ramen", photo: "ramen" },
  { key: "sushi", photo: "nigiri" },
  { key: "rolls", photo: "roll" },
  { key: "sides", photo: "edamame" },
  { key: "sets" },
];

const dishes = [
  { name: "dishTonkotsu", group: "ramen", price: "15.00", rating: "4.5", photos: ["ramen"] },
  { name: "dishSalmonRoll", group: "rolls", price: "9.50", rating: "4.8", photos: ["roll"] },
  { name: "dishSalmonNigiri", group: "sushi", price: "7.00", rating: "4.7", photos: ["nigiri"] },
  { name: "dishEdamame", group: "sides", price: "4.50", rating: "4.6", photos: ["edamame"] },
  {
    name: "dishRamenSet",
    group: "sets",
    price: "18.50",
    rating: "4.8",
    photos: ["ramen", "edamame"],
  },
  {
    name: "dishSalmonSet",
    group: "sets",
    price: "14.50",
    rating: "4.9",
    photos: ["roll", "nigiri"],
  },
  {
    name: "dishRamenNigiri",
    group: "sets",
    price: "20.00",
    rating: "4.8",
    photos: ["ramen", "nigiri"],
  },
  {
    name: "dishMakiSet",
    group: "sets",
    price: "12.50",
    rating: "4.7",
    photos: ["roll", "edamame"],
  },
  {
    name: "dishNigiriSet",
    group: "sets",
    price: "10.50",
    rating: "4.7",
    photos: ["nigiri", "edamame"],
  },
  {
    name: "dishRamenRoll",
    group: "sets",
    price: "22.50",
    rating: "4.9",
    photos: ["ramen", "roll"],
  },
];

export function PullToRefreshDemo({
  accent,
  text,
  files,
}: {
  accent: string;
  text: Record<string, string>;
  files: Record<string, string>;
}) {
  const phone = useRef<HTMLDivElement>(null);
  const favoritesButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const instructions = useId();
  const [category, setCategory] = useState("all");
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [updatedAt, setUpdatedAt] = useState("");
  const atlas = files.hand!;

  useEffect(() => {
    if (!phone.current) return;
    return mountPullToRefresh(
      phone.current,
      atlas,
      {
        idle: text.idle!,
        pulling: text.pulling!,
        armed: text.armed!,
        cancel: text.cancel!,
        refreshing: text.refreshing!,
        refreshed: text.refreshed!,
      },
      () =>
        setUpdatedAt(
          new Date().toLocaleTimeString(document.documentElement.lang, {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          }),
        ),
    );
  }, [atlas, text]);

  const shown = dishes.filter(
    (dish) =>
      (category === "all" || dish.group === category) &&
      (!favoritesOnly || favorites.has(dish.name)),
  );

  function toggleFavorite(name: string, button: HTMLButtonElement) {
    if (favoritesOnly && document.activeElement === button) {
      const next = [...(menu.current?.querySelectorAll("button") ?? [])].find(
        (item) => item !== button,
      );
      (next ?? favoritesButton.current)?.focus({ preventScroll: true });
    }
    setFavorites((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <StudyPanel accent={accent} label={text.label!} className={styles.panel}>
      <p id={instructions} className="spn-body spn-lede">
        {text.lede}
      </p>
      <div className={styles.stage}>
        <div ref={phone} className={`${styles.phone} phone`}>
          <div className={styles.statusBar} aria-hidden="true">
            <span>9:41</span>
            <span className={`${styles.island} island`} />
            <span className={styles.statusIcons}>
              <span className={styles.bars}>
                <i />
                <i />
                <i />
                <i />
              </span>
              <i className={styles.battery} />
            </span>
          </div>
          <div
            className={`${styles.screen} screen`}
            data-lenis-prevent=""
            role="region"
            aria-label={text.menuAria}
            aria-describedby={instructions}
            tabIndex={0}
          >
            <div className={`${styles.sheet} sheet`}>
              <header className={styles.location}>
                <span className={styles.brandStamp} lang="ja" aria-hidden="true">
                  米
                </span>
                <span>
                  <small>{text.locationLabel}</small>
                  <strong>{text.locationName}</strong>
                </span>
                <button
                  ref={favoritesButton}
                  className={styles.favoritesButton}
                  type="button"
                  aria-label={text.favoritesAria}
                  aria-pressed={favoritesOnly}
                  onClick={() => setFavoritesOnly((previous) => !previous)}
                >
                  <span aria-hidden="true">{favoritesOnly ? "♥" : "♡"}</span>
                </button>
              </header>
              <div className={styles.titleRow}>
                <h2>{text.popular}</h2>
                <div className={styles.pullActions}>
                  <span className={`${styles.feedback} feedback`} role="status" aria-atomic="true">
                    {text.idle}
                  </span>
                  <button type="button" className={`${styles.refreshButton} demo-button`}>
                    {text.refresh}
                  </button>
                </div>
              </div>
              <div className={styles.categories} role="group" aria-label={text.categoriesAria}>
                {categories.map(({ key, photo }) => (
                  <button
                    key={key}
                    className={styles.category}
                    type="button"
                    aria-pressed={category === key}
                    onClick={() => setCategory(key)}
                  >
                    {photo && (
                      <img src={files[photo]} width={22} height={17} draggable={false} alt="" />
                    )}
                    {text[key]}
                  </button>
                ))}
              </div>
              <div className={styles.promo} style={{ backgroundImage: `url("${files.banner}")` }}>
                <strong>{text.promoTitle}</strong>
                <small>{text.promoSubtitle}</small>
              </div>
              <ul ref={menu} className={styles.menu} aria-label={text.dishesAria}>
                {shown.map((dish) => (
                  <li key={dish.name} className={`${styles.card} card`}>
                    <button
                      className={styles.favorite}
                      type="button"
                      aria-label={`${text.favoriteAria} · ${text[dish.name]}`}
                      aria-pressed={favorites.has(dish.name)}
                      onClick={(e) => toggleFavorite(dish.name, e.currentTarget)}
                    >
                      <span aria-hidden="true">{favorites.has(dish.name) ? "♥" : "♡"}</span>
                    </button>
                    <div className={styles.food} data-pair={dish.photos.length > 1 || undefined}>
                      {dish.photos.map((photo) => (
                        <img
                          key={photo}
                          src={files[photo]}
                          width={130}
                          height={104}
                          alt=""
                          draggable={false}
                        />
                      ))}
                    </div>
                    <h3>{text[dish.name]}</h3>
                    <div className={styles.meta}>
                      <span className={styles.price}>${dish.price}</span>
                      <span className={styles.rating}>
                        <b aria-hidden="true">★ </b>
                        {dish.rating}
                        <span className="sr-only"> / 5</span>
                      </span>
                    </div>
                  </li>
                ))}
                {shown.length === 0 && <li className={styles.empty}>{text.empty}</li>}
              </ul>
              <footer className={styles.menuFooter}>
                <span className="menu-time">
                  {updatedAt ? `${text.updated} ${updatedAt}` : text.opened}
                </span>
                <span className={styles.credits}>
                  <a href="https://dribbble.com/shots/23699345-UI-exploration">
                    {text.designCredit}
                  </a>
                  <span aria-hidden="true"> · </span>
                  <a href="https://github.com/zaferayan/pull-to-refresh">{text.sourceCredit}</a>
                </span>
              </footer>
            </div>
          </div>
          <canvas className={`${styles.motion} motion`} aria-hidden="true" hidden />
        </div>
      </div>
    </StudyPanel>
  );
}
