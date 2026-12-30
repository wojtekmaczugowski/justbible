"use client";
import { useEffect } from "react";

// Animate only on entry. Content remains usable even if observation is unavailable.
const tiles =
  ".start, .bibleYet, .hero, .card, .momentPost, .bookCard, .groupCover, .alarm, .summaryCam, .widgets, .remember";
const items =
  ".momentRail > button, .week > button, .month > button, .chapters > button, .line, .verse, .photos > .photo";
const selector = [
  tiles,
  items,
  "header > div, .customize, .tabs, .activityHeading",
].join(", ");
export function useScrollReveal(ready: boolean, page: string) {
  useEffect(() => {
    const root = document.querySelector("main:not(.full)");
    if (
      !ready ||
      !root ||
      !window.IntersectionObserver ||
      !Element.prototype.animate
    )
      return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const playing = new Map<Element, Animation>();
    function stop(el: Element) {
      playing.get(el)?.cancel();
      playing.delete(el);
    }
    // Keep an entry in progress through tiny scroll reversals at the viewport edge.
    const observer = new IntersectionObserver((entries) => {
      if (reduce.matches) return;
      let order = 0;
      for (const {
        target,
        isIntersecting,
        boundingClientRect: rect,
      } of entries) {
        if (!isIntersecting) {
          if (
            rect.bottom < -10 ||
            rect.top > innerHeight + 10 ||
            rect.right < -10 ||
            rect.left > innerWidth + 10
          )
            stop(target);
          continue;
        }
        if (playing.has(target) || target.matches(":focus-within,:disabled"))
          continue;
        const small = target.matches(items);
        const tile = target.matches(tiles);
        const distance =
          (rect.top < 0 ? 1 : rect.top > innerHeight - 16 ? -1 : 1) *
          (small ? 4 : 8);
        const delay = Math.min(order++, 5) * 22;
        const animation = target.animate(
          [
            {
              opacity: small ? 0.76 : 0.62,
              translate: "0 " + distance + "px",
              scale: tile ? ".988" : ".996",
            },
            { opacity: 1, translate: "0 0", scale: "1" },
          ],
          {
            duration: small ? 420 : 560,
            delay,
            easing: "cubic-bezier(.22,.74,.24,1)",
            fill: "backwards",
          },
        );
        playing.set(target, animation);
        animation.onfinish = () => {
          if (playing.get(target) === animation) playing.delete(target);
        };
      }
    });
    function watch(el: Element) {
      if (!el.closest("dialog, .story, .lens")) observer.observe(el);
    }
    function scan(node: Node, add: boolean) {
      if (!(node instanceof Element)) return;
      const visit = add
        ? watch
        : (el: Element) => {
            observer.unobserve(el);
            stop(el);
          };
      if (node.matches(selector)) visit(node);
      node.querySelectorAll(selector).forEach(visit);
    }
    scan(root, true);
    const changes = new MutationObserver((records) => {
      for (const r of records) {
        r.removedNodes.forEach((n) => scan(n, false));
        r.addedNodes.forEach((n) => scan(n, true));
      }
    });
    changes.observe(root, { childList: true, subtree: true });
    function cancelAll() {
      playing.forEach((_, el) => stop(el));
    }
    reduce.addEventListener("change", cancelAll);
    return () => {
      changes.disconnect();
      observer.disconnect();
      cancelAll();
      reduce.removeEventListener("change", cancelAll);
    };
  }, [ready, page]);
}
