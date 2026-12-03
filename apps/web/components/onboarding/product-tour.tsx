"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import styles from "./product-tour.module.css";

const steps = [
  { target: '[data-tour="home"]', title: "Welcome to ScholAu", text: "Your courses and daily plan live here. Let’s take a quick look." },
  { target: '[data-tour="course"]', title: "Start with a course", text: "Open a course to find your lessons and learning materials.", empty: "Tap Browse courses to choose your courses and start learning." },
  { target: '[data-tour="practice"]', title: "Put it into practice", text: "Use flashcards, quizzes, mock exams and past questions to check what you know.", empty: "Once you choose a course, its available practice tools appear here." },
  { target: '#plan-your-day', title: "Make a little plan", text: "Add your timetable, a task or a countdown for your next exam." },
  { target: 'nav[aria-label="Main"] a[href="/battles"]', title: "Learn through play", text: "Find study battles and games in Play. You’re ready to explore." },
] as const;

export function ProductTour({ owner, ready }: { owner: string; ready: boolean }) {
  const router = useRouter();
  const client = useQueryClient();
  const [step, setStep] = useState(0);
  const [closed, setClosed] = useState(false);
  const [replay, setReplay] = useState(false);
  const [locallyDone, setLocallyDone] = useState(true);
  const [position, setPosition] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const card = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const key = `scholau.tour.v1:${owner}`;
  const status = useQuery({
    queryKey: ["scholau", "product-tour", owner],
    enabled: ready,
    queryFn: async () => {
      const result = await getBrowserSupabase().rpc("get_product_tour_v1");
      if (result.error) throw result.error;
      return result.data as { completed: boolean; profile_ready: boolean };
    },
    staleTime: Infinity,
    retry: 1,
  });
  const finish = useMutation({
    mutationFn: async () => {
      const result = await getBrowserSupabase().rpc("complete_product_tour_v1");
      if (result.error) throw result.error;
    },
    retry: 2,
    onSuccess: () => { client.setQueryData(["scholau", "product-tour", owner], { completed: true, profile_ready: true }); },
  });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setReplay(new URLSearchParams(window.location.search).get("tour") === "1");
      try { setLocallyDone(localStorage.getItem(key) === "done"); } catch { setLocallyDone(false); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [key]);
  const open = ready && !closed && status.data?.profile_ready === true && (replay || (!locallyDone && !status.data.completed));
  function dismiss() {
    setClosed(true);
    try { localStorage.setItem(key, "done"); } catch { /* Account persistence remains available. */ }
    finish.mutate();
    if (replay) router.replace("/home", { scroll: false });
    previousFocus.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    card.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const visibleTarget = () => Array.from(document.querySelectorAll<HTMLElement>((steps[step] ?? steps[0]).target)).find(node => node.getClientRects().length > 0);
    const target = visibleTarget();
    target?.scrollIntoView({ behavior: "instant", block: "center", inline: "nearest" });
    function measure() {
      const rect = visibleTarget()?.getBoundingClientRect();
      setPosition(rect ? { top: rect.top - 4, left: rect.left - 4, width: rect.width + 8, height: rect.height + 8 } : null);
    }
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    const observer = new ResizeObserver(measure);
    if (target) observer.observe(target);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [open, step]);
  if (!open) return null;
  const current = steps[step] ?? steps[0];
  const noCourses = !document.querySelector('[data-tour="has-course"]');
  return <>
    {position ? <div aria-hidden className={styles.highlight} style={position} /> : null}
    <section ref={card} tabIndex={-1} role="region" aria-label="Quick tour" className={styles.card}
      style={position && position.top > window.innerHeight / 2 ? { top: "max(16px, env(safe-area-inset-top))", bottom: "auto" } : undefined}
      onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); dismiss(); } }}>
      <div className={styles.meta}><span>{step + 1} of {steps.length}</span><button type="button" onClick={dismiss}>Skip</button></div>
      <div aria-live="polite" aria-atomic="true"><h2>{current.title}</h2><p>{noCourses && "empty" in current ? current.empty : current.text}</p></div>
      <div className={styles.actions}><Button size="sm" variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button><Button size="sm" onClick={() => { if (step === steps.length - 1) dismiss(); else setStep(step + 1); }}>{step === steps.length - 1 ? "Start studying" : "Next"}</Button></div>
    </section>
  </>;
}
