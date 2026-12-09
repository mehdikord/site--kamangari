/** Four-point spark, the same glyph at every size. */
function Spark({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} style={style}>
      <path d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z" fill="currentColor" />
    </svg>
  );
}

const rise = (step: number) => ({ animationDelay: `${120 + step * 90}ms` });

/**
 * The shop's motto above the hero: "spark" catches fire, "details" sits on a ruler,
 * and a fuse runs from the end of the line to the edge of the page.
 */
export function HeroSlogan() {
  return (
    <div className="mb-3 flex items-center gap-5 lg:mb-4">
      <p className="heading slogan shrink-0 text-[clamp(1rem,4.5vw,1.5rem)] leading-[1.9] text-carbon lg:text-[1.75rem]">
        <span className="slogan-rise" style={rise(0)}>از </span>
        <span className="slogan-rise relative" style={rise(1)}>
          <span className="slogan-spark-word">جرقه</span>
          <Spark className="slogan-twinkle absolute -top-1.5 -end-2.5 size-3 text-flare lg:-top-2 lg:-end-3.5 lg:size-4" />
          <Spark className="slogan-twinkle absolute top-1 -end-4.5 size-1.5 text-brand lg:-end-6 lg:size-2" style={{ animationDelay: "-1.1s" }} />
        </span>
        <span className="slogan-rise" style={rise(2)}> تا </span>
        <span className="slogan-rise relative" style={rise(3)}>
          جزئیات
          <span aria-hidden="true" className="slogan-ruler absolute inset-x-0 bottom-[0.12em] h-[0.3em] text-[#2a4bc4]/70" />
        </span>
        <span className="slogan-rise" style={rise(4)}>، </span>
        <span className="slogan-rise" style={rise(5)}>همه‌چیز </span>
        <span className="slogan-rise" style={rise(6)}>
          اینجاست<span className="text-brand">!</span>
        </span>
      </p>

      {/* the fuse: a hairline with an ember running along it */}
      <span aria-hidden="true" className="slogan-fuse relative hidden h-px flex-1 overflow-hidden md:block">
        <span className="slogan-ember absolute top-1/2 right-0 size-1.5 -translate-y-1/2 rounded-full bg-flare" />
      </span>
      <Spark className="slogan-twinkle hidden size-2.5 shrink-0 text-flare/70 md:block" style={{ animationDelay: "-0.6s" }} />
    </div>
  );
}
