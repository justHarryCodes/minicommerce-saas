"use client";

// "Every tool your store needs": the tool cards stack as you scroll. Each card
// sticks a little below the one before it and the next one slides up over it,
// while the cards underneath sink back slightly, like a pile of cards being
// dealt. Scrolling back up unstacks them in reverse (pure position: sticky,
// so it follows the scroll exactly). Cards have one chamfered corner (top
// right); every other corner is square.
import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";

/** Size of the cut-off top-right corner */
const CUT = 56;
export const CHAMFER = `polygon(0 0, calc(100% - ${CUT}px) 0, 100% ${CUT}px, 100% 100%, 0 100%)`;

function StackCard({
  i,
  total,
  progress,
  id,
  children,
}: {
  i: number;
  total: number;
  progress: MotionValue<number>;
  id?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  // Once the cards after this one start arriving, sink back a little (the last card stays full size)
  const start = i / total;
  const target = 1 - (total - 1 - i) * 0.04;
  const scale = useTransform(progress, [start, 1], [1, target]);
  const dim = useTransform(progress, [start, Math.min(1, start + 1 / total)], [0, i === total - 1 ? 0 : 0.08]);

  return (
    <div id={id} className="sticky scroll-mt-24" style={{ top: `calc(5.5rem + ${i * 18}px)` }}>
      <motion.div
        style={reduce ? undefined : { scale, transformOrigin: "50% 0%" }}
        // drop-shadow follows the chamfered shape (box-shadow would be clipped)
        className="[filter:drop-shadow(0_24px_48px_rgba(0,0,0,0.18))]"
      >
        <div className="relative" style={{ clipPath: CHAMFER }}>
          {children}
          {/* Covered cards darken slightly so the top card reads first */}
          {!reduce && <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: dim }} />}
        </div>
      </motion.div>
    </div>
  );
}

export default function ToolStack({ cards }: { cards: { id: string; node: React.ReactNode }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  return (
    <div ref={ref} className="relative flex flex-col gap-[14vh] pb-[6vh]">
      {cards.map((c, i) => (
        <StackCard key={c.id} id={c.id} i={i} total={cards.length} progress={scrollYProgress}>
          {c.node}
        </StackCard>
      ))}
    </div>
  );
}
