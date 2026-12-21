/**
 * Scripty page: condensed user journey map and sitemap.
 * Source: Figma file "AI PipeLine" (User Journey Map — Lucas 1:453, SiteMap V2 17:133), read 2026-12-21.
 * Journey copy is shortened from the Figma text (meaning kept); the Figma wording “Novi style” is written “Noë style”.
 */
export type JourneyPhase = {
  number: string
  title: string
  /** Estimated feeling, 1 = difficult … 5 = positive (a directional estimate, not participant-rated). */
  score: number
  mood: string
  touchpoints: string
  actions: string
  thoughts: string
  opportunity: string
}

export const journeyPhases: JourneyPhase[] = [
  { number: '01', title: 'Receive batch & direction', score: 2.5, mood: 'Uncertain about batch scope',
    touchpoints: 'Art treatment, leader, client decisions, shot assignment. Work arrives in batches, and later rounds may reuse, change, or replace earlier work.',
    actions: 'Receives the art treatment and shot assignments, confirms the current batch, and holds unresolved client directions.',
    thoughts: '“Which shots are ready now, and what should wait? If the next batch changes direction, what can carry over?”',
    opportunity: 'Make the current batch, unresolved decisions, and reusable context clear.' },
  { number: '02', title: 'Set up project context', score: 2.5, mood: 'Prepared, but setup feels heavy',
    touchpoints: 'Claude, local folders, Project Setting, scene and shot folders. Clean setup takes 2–3 hours, with many repeated instructions about project context.',
    actions: 'Uses Claude to extract shot directions and references, then organizes Project Setting, batch, scene, and shot folders.',
    thoughts: '“Does Claude understand the whole project, each shot, and where its inputs belong? How much setup is needed first?”',
    opportunity: 'Make project context and shot folder setup reusable, so there are fewer repeated instructions.' },
  { number: '03', title: 'Prepare casting & stills', score: 3.5, mood: 'More confident with casting and inputs',
    touchpoints: 'Nano Banana, Kling Elements, ComfyUI, client location images, art-treatment references. Casting lives in Kling; other references are combined by hand in ComfyUI.',
    actions: 'Creates face and three-view casting in Nano Banana, uploads it as Kling Elements, and combines character, location, and references in ComfyUI to make stills.',
    thoughts: '“Are the casting, real client environment, treatment references, and shot brief aligned in this still?”',
    opportunity: 'Keep casting, client imagery, references, and shot brief together while preparing and reviewing a still.' },
  { number: '04', title: 'Generate & refine', score: 2.5, mood: 'Still selection takes repeated trials',
    touchpoints: 'ComfyUI, still candidates, Claude prompts, Kling modes. Reopening a graph to find settings is manual; resampling is slow and image-to-image edits may lose quality.',
    actions: 'Reviews stills for cast, environment, composition, light, and Noë style; refines from raw assets or edits the selected still; tests video prompts across modes.',
    thoughts: '“Is the issue in the source image, prompt, or mode? Can I continue from the exact inputs that made this version?”',
    opportunity: 'Link each selected still to its raw inputs and ComfyUI settings, supporting both regeneration and edits without losing lineage.' },
  { number: '05', title: 'Review & diagnose', score: 2, mood: 'Frustrated by branching and recovery',
    touchpoints: 'Kling AI, shared account, Frame, art director. A candidate video and its exact prompt, still, mode, and settings may be stored separately. Up to 20 generations run at once; more queue.',
    actions: 'Asks Claude to expand a prompt, tests first-frame, start/end-frame, and Omni modes, compares video batches, and uploads picks to Frame.',
    thoughts: '“Which mode and prompt produced this candidate? Can I compare branches without losing their settings?”',
    opportunity: 'Keep each candidate linked to its still, prompt, Kling mode, and settings, and show the shared queue status.' },
  { number: '06', title: 'Revise & hand off', score: 2.5, mood: 'Relief if approved; revision needs diagnosis',
    touchpoints: 'Frame, ComfyUI, Kling history, local folders, editor handoff. Short feedback leaves Lucas to diagnose which step to revisit; a revised still may lose its link to the latest video.',
    actions: 'Reads the art director’s note, diagnoses whether to revisit the still, prompt, motion, mode, or settings, then hands off an approved version or reruns.',
    thoughts: '“What should I change based on the Frame note? Can I preserve what works when I replace one input?”',
    opportunity: 'Attach Frame feedback to the exact candidate and help return to the still, prompt, or mode that needs revision.' },
]

export const journeyCaveat = 'The 1–5 curve is a directional estimate inferred from an interview, not a rating given by the participant.'

export type SiteNode = { label: string; /** Group labels (BasicData, generation) and the action pill are styled differently. */ kind?: 'group' | 'action'; children?: SiteNode[] }

const basicData: SiteNode = { label: 'BasicData', kind: 'group', children: [{ label: 'History Video List' }, { label: 'Basic Information (Size / ratio / model)' }, { label: 'Prompt' }] }

export const siteMap: SiteNode = {
  label: 'Project Gallery',
  children: [
    { label: 'Shot List', children: [{ label: 'Scene / Chapter', children: [{ label: 'Shot card', children: [
      { label: 'Media Display Window' },
      { label: 'BasicData', kind: 'group', children: [{ label: 'History Video Map' }, { label: 'Basic Information (Size / ratio / model)' }, { label: 'Prompt' }] },
      { label: 'generation', kind: 'group', children: [
        { label: 'KeyFrame (Image) List', children: [{ label: 'Image card' }] },
        { label: 'Casting (Image) List', children: [{ label: 'Image card' }] },
        { label: 'Scene (Image) List', children: [{ label: 'Image card' }] },
        { label: 'Props (Image) List', children: [{ label: 'Image card' }] },
        { label: 'Intention', children: [{ label: 'Input Intention', kind: 'action' }] },
        { label: 'Current Prompt' },
        { label: 'Select Model' },
        { label: 'Generation', children: [{ label: 'Generate', kind: 'action' }] },
      ] },
    ] }] }] },
    { label: 'Assets Library', children: [{ label: 'Casting', children: [{ label: 'Image card' }] }] },
    { label: 'Queue', children: [{ label: 'Generation Card', children: [basicData] }] },
    { label: 'Screening', children: [{ label: 'Generation Card', children: [basicData] }] },
  ],
}
