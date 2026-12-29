import { SiteHeader } from '../components/layout/SiteHeader'
import { Footer } from '../components/layout/Footer'
import { PHONE, useMediaQuery } from '../hooks/useMediaQuery'
import { media } from '../content/media'

export function AboutPage() {
  // Phones frame the intro so it joins the grid of cells below.
  const phone = useMediaQuery(PHONE)
  return <div className="about-page">
    <SiteHeader />
    <main>
      <section className={`about-intro ${phone ? 'frame' : ''}`}>
        <h1>Hi, I’m Shuoyue Wu , an idealistic AI designer, developer, and new media artist. My work spans Consumer Product, B2B Solutions, and design agency, where I develop AI workflows to address complex commercial challenges. As an artist, I explore the subtle connection between people and their environments, turning hidden stories into compelling narratives.<br />Welcome to my website!</h1>
        <img className="about-intro__portrait" src={media.about.imgEllipse74} alt="Portrait of Shuoyue Wu" />
      </section>
      <section className="about-columns cells" aria-label="About Shuoyue Wu">
        <div className="frame"><span>/CURRENTLY</span><p>Studying at NYU Tisch’s ITP program (M.P.S. in Interactive Telecommunications), expecting to graduate in May 2027.</p></div>
        <div className="frame"><span>/Projects I worked on</span><p>Masterise Homes (The Ritz-Carlton Residences, Hanoi)<br />101 Franklin NYC<br />Ethancia Resort<br />TRANSSION<br />Etihad Airways<br />JD.com</p></div>
        <div className="frame"><span>/VALUES</span><p>COLLABORATION<br />CREATIVITY<br />EFFICIENCY<br />SYSTEMATISATION<br />INNOVATION<br />COMMUNICATION</p></div>
        <div className="frame"><span>/People I’m Grateful For</span><p>Danny Drohojowski<br />Henry Turner<br />Alex Suber<br />Anna Gudnason<br />Zheng Chen<br />Fuhong Han<br />Yaya Ni</p></div>
      </section>
      <section className="about-cv"><h2>C.V.</h2><div className="about-cv__rows frame"><div><span>2026 - Now</span><span>◦</span><span>To Be Continued</span></div><div><span>2025 - 2027</span><span>◦</span><span>NYU Tisch ITP</span><span>AIGC, User Experience, Web Design, Physical Computing</span><span className="about-cv__tag">/Education</span></div><div><span>2026 Fall</span><span>◦</span><span>MIA (AI Short Film)</span><span>AI Producer, Director Daniel Castro, Screened at Google Flow Sessions</span><span className="about-cv__tag">/Work</span></div><div><span>2026 Summer</span><span>◦</span><span>Noë &amp; Associates</span><span>Creative Technologist Intern, AI film maker</span><span className="about-cv__tag">/Work</span></div><div><span>2026 Summer</span><span>◦</span><span>CURRENTS 2026, Santa Fe</span><span>Exhibiting Artist, Eros Trilogy &amp; 0.83–1.17Hz: Morphogenesis of the Meditation Field</span><span className="about-cv__tag">/Exhibition</span></div><div><span>2025 Summer</span><span>◦</span><span>CUE</span><span>Product Manager, ToC Product, Comfy Workflow developer</span><span className="about-cv__tag">/Work</span></div><div><span>2024 Summer</span><span>◦</span><span>JingDong</span><span>Creative Technologist Intern, B2B Product, LoRA training, Stable Diffusion based UX/UI design</span><span className="about-cv__tag">/Work</span></div><div><span>2021 - 2025</span><span>◦</span><span>Communication University of China</span><span>New Media Art</span><span className="about-cv__tag">/Education</span></div></div></section>
    </main>
    <Footer />
  </div>
}
