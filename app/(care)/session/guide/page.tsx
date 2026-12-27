import { GUIDE, GUIDE_MINUTES } from "@/lib/care/guide";
import s from "@/components/care/care.module.css";

/** The 社工's guide (docs/care-pilot.md 4.7): public, prints on one A4 page. */
export default function GuidePage() {
  return (
    <div className={s.screen}>
      <main id="content" className={`${s.body} ${s.wide}`}>
        <h1 className={s.title}>{GUIDE.title}</h1>
        <p className={s.text}>大約 {GUIDE_MINUTES} 分鐘，不用帳號，用手機就可以。</p>

        <h2 className={s.legend}>大家會做什麼</h2>
        <table className={s.table}>
          <tbody>
            {GUIDE.steps.map((st) => (
              <tr key={st.name}>
                <td>{st.name}</td>
                <td>{st.what}</td>
                <td className={s.num}>{st.minutes} 分鐘</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className={s.legend}>帶的人要做什麼</h2>
        <ol className={s.text} style={{ paddingLeft: 24, margin: 0 }}>
          {GUIDE.host.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ol>

        <h2 className={s.legend}>存了什麼</h2>
        <p className={s.text}>{GUIDE.stored}</p>

        <h2 className={s.legend}>打不開的時候</h2>
        <p className={s.text}>{GUIDE.stuck}</p>

        <h2 className={s.legend}>做完之後可以問</h2>
        <ol className={s.text} style={{ paddingLeft: 24, margin: 0 }}>
          {GUIDE.after.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
      </main>
    </div>
  );
}
