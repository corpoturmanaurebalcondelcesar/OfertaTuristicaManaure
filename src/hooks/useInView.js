import { useEffect, useState } from 'react';
/** true mientras el elemento esté visible (IntersectionObserver; sin listeners de scroll). */
export default function useInView(ref, amount = 0.2) {
  const [v, setV] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setV(e.isIntersecting), { threshold: amount });
    io.observe(el); return () => io.disconnect();
  }, [ref, amount]);
  return v;
}
