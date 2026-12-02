"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

// Coreografía de entrada de toda la web, declarada con atributos en el HTML:
//
//   data-hero="eyebrow|title|sub|body|cta"  entrada del hero (una sola vez al cargar)
//   data-split                              titular que sube línea por línea al entrar en pantalla
//   data-reveal                             bloque que aparece subiendo un poco
//   data-stagger                            grilla: los hijos entran como una ola (pausas que se acortan)
//   data-parallax="0.08"                    desplazamiento ligado al scroll (solo decoración)
//
// Con "reducir movimiento" no se anima nada: el CSS no oculta nada y este director no arranca.
// Si este componente no llega a montar, una animación CSS de respaldo muestra todo a los 4 s (globals.css).

const EASE = "expo.out";
// pausas que se acortan: la ola arranca marcada y termina junta (nunca un metrónomo)
const WAVE = [0, 0.07, 0.13, 0.18, 0.22, 0.25];
const waveDelay = (i: number) => WAVE[Math.min(i, WAVE.length - 1)];

function hero() {
  const q = (k: string) => document.querySelector<HTMLElement>(`[data-hero="${k}"]`);
  const title = q("title");
  // sin titular no hay coreografía de hero: lo marcado se muestra tal cual (nunca queda oculto)
  if (!title) {
    const marked = document.querySelectorAll("[data-hero]");
    if (marked.length) gsap.set(marked, { autoAlpha: 1 });
    return;
  }
  const tl = gsap.timeline({ defaults: { ease: EASE }, delay: 0.1 });
  // titular (protagonista): cada palabra sale de detrás de su línea
  const split = SplitText.create(title, { type: "lines,words", mask: "lines", linesClass: "split-line" });
  gsap.set(title, { autoAlpha: 1 });
  tl.from(split.words, { yPercent: 110, duration: 1.05, stagger: { amount: 0.32, ease: "power2.out" } }, 0);
  // decoración: solo aparece, junto con el titular
  const eyebrow = q("eyebrow");
  if (eyebrow) tl.fromTo(eyebrow, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: "power1.out" }, 0);
  // apoyo: se superponen al titular con recorridos cada vez más cortos
  const sub = q("sub");
  if (sub) tl.fromTo(sub, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.28);
  const body = q("body");
  if (body) tl.fromTo(body, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.4);
  const cta = q("cta");
  if (cta) tl.fromTo(cta, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.7 }, 0.48);
}

function splits() {
  for (const el of gsap.utils.toArray<HTMLElement>("[data-split]")) {
    const split = SplitText.create(el, { type: "lines", mask: "lines", linesClass: "split-line" });
    gsap.set(el, { autoAlpha: 1 });
    gsap.from(split.lines, {
      yPercent: 105,
      duration: 1,
      ease: EASE,
      stagger: 0.09,
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  }
}

function reveals() {
  for (const el of gsap.utils.toArray<HTMLElement>("[data-reveal]")) {
    gsap.fromTo(
      el,
      { autoAlpha: 0, y: 24 },
      { autoAlpha: 1, y: 0, duration: 0.9, ease: EASE, scrollTrigger: { trigger: el, start: "top 90%", once: true } },
    );
  }
  for (const group of gsap.utils.toArray<HTMLElement>("[data-stagger]")) {
    const items = Array.from(group.children) as HTMLElement[];
    gsap.set(group, { autoAlpha: 1 });
    // la primera fila sube más; las demás, menos (jerarquía en la ola)
    items.forEach((item, i) => {
      gsap.fromTo(
        item,
        { autoAlpha: 0, y: i < 4 ? 36 : 22 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.85,
          ease: EASE,
          delay: waveDelay(i),
          scrollTrigger: { trigger: group, start: "top 85%", once: true },
        },
      );
    });
  }
}

function parallax() {
  for (const el of gsap.utils.toArray<HTMLElement>("[data-parallax]")) {
    const k = parseFloat(el.dataset.parallax || "0.08");
    gsap.fromTo(
      el,
      { yPercent: -k * 100 },
      { yPercent: k * 100, ease: "none", scrollTrigger: { trigger: el.parentElement ?? el, start: "top bottom", end: "bottom top", scrub: true } },
    );
  }
}

export default function MotionDirector() {
  const pathname = usePathname();
  useEffect(() => {
    const html = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    html.classList.add("motion-on");
    let ctx: gsap.Context | null = null;
    let alive = true;
    // las líneas se cortan con la fuente final: se espera a que cargue
    document.fonts.ready.then(() => {
      if (!alive) return;
      ctx = gsap.context(() => {
        hero();
        splits();
        reveals();
        parallax();
      });
      ScrollTrigger.refresh();
    });
    return () => {
      alive = false;
      ctx?.revert();
    };
  }, [pathname]);
  return null;
}
