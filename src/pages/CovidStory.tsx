import type { ReactNode } from 'react'
import { Dashboard } from '../features/covid/Dashboard'
import { Descent, ScalePair, Waves } from '../features/covid/figures'
import '../features/covid/covid.css'

const Heading = ({ children }: { children: ReactNode }) => <div className="story-heading"><h2>{children}</h2></div>
const Sub = ({ children }: { children: ReactNode }) => <div className="story-sub"><h3>{children}</h3></div>
const Text = ({ children }: { children: ReactNode }) => <div className="story-paragraphs">{children}</div>
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>

const levels: [string, string, string][] = [
  ['World', '195 countries and territories with a population figure', 'c_data/world'],
  ['Country', 'States, provinces or regions, for 25 countries', 'world/c_subs/United_States'],
  ['US state', 'Counties', '…/United_States/c_subs/New_York'],
  ['New York City', '5 boroughs', 'c_data/nyc'],
  ['Borough', 'Zip codes', 'nyc/c_subs/Queens'],
]
const choices: [string, string][] = [
  ['Colors that fit the place', 'With one fixed set of classes, every US state fell into the same color for cases per 100k. The classes are now computed from the places and date on screen. Close values get close tones, so a small difference is not drawn as a large one.'],
  ['One color scale while playing', 'During playback the scale is fitted to the whole period. A region that turns lighter has really gone up.'],
  ['On day is a 7-day average', 'On the last day of the data, 71% of countries reported no new cases, as many no longer reported daily. An average over the week before shows the trend instead of the reporting schedule.'],
  ['New York City as one place', 'The county data lists the five boroughs as separate counties. Here they are added up to one city, which then opens into boroughs and zip codes from the city’s own data.'],
  ['One level at a time', 'The list shows only the level that is open. Each level keeps its own selection, so going into a state and back changes nothing.'],
  ['A ranking where a map is missing', 'France reports its mainland as one number, and Denmark and New Zealand list only overseas territories. A map would show almost nothing, so their regions are ranked as bars.'],
]

/** COVID-19 page body: the working dashboard first, then what it shows and how it is built. */
export function CovidStory() {
  return <div className="covid">
    <Heading>Dashboard</Heading>
    <Text><p>Click a place on the map or choose one from the path above it. The list on the right selects places to compare as lines.</p></Text>
    <Dashboard />

    <Heading>Spatial Inequality</Heading>
    <Sub>/Total and Per 100k</Sub>
    <Text><p>A total mostly shows where many people live. India is third by total, with 530,779 reported deaths, but that is 38 per 100k people. Peru has fewer than half as many deaths and the highest rate of all, 666 per 100k.</p></Text>
    <ScalePair />
    <Sub>/From the World to a Zip Code</Sub>
    <Text><p>Every average hides a range. Queens lost 581 people per 100k, but its zip codes run from 52 to 1,120.</p></Text>
    <Descent />

    <Heading>Temporal Inequality</Heading>
    <Text><p>The pandemic did not reach everyone at the same time. Twelve countries are ordered by the date on which reported deaths passed 100 per 100k people; each column is one week. Peru passed that line in June 2020, Germany in May 2021. South Korea, Japan, New Zealand and India stayed below it.</p></Text>
    <Waves />

    <Heading>How It Is Built</Heading>
    <Sub>/Data</Sub>
    <Text><p>There is no server. The page reads small JSON files, one per day and one per region, and every level has the same structure as the one above it. The dashboard covers January 22, 2020 to March 9, 2023, the last day in the Johns Hopkins data.</p></Text>
    <dl className="story-media covid-table stack">{levels.map(([name, text, path]) => <div className="frame" key={name}><dt>{name}</dt><dd>{text}</dd><dd><code>{path}</code></dd></div>)}</dl>
    <Sub>/Choices</Sub>
    <dl className="story-media covid-table covid-table--text stack">{choices.map(([name, text]) => <div className="frame" key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
    <Sub>/Credits</Sub>
    <Text>
      <p>Developed by John Henry Thompson, Shindy Johnson and Shuoyue Wu.</p>
      <p>Data: <Out href="https://github.com/CSSEGISandData/COVID-19">Johns Hopkins CSSE</Out> and <Out href="https://github.com/nychealth/coronavirus-data">NYC Health</Out>. The two sources count slightly differently, so a borough can differ from the county of the same name. All numbers are reported counts, and places tested and recorded differently.</p>
      <p>World map: <Out href="https://simplemaps.com">Simplemaps</Out>. Flags: <Out href="https://gitlab.com/catamphetamine/country-flag-icons">country-flag-icons</Out>.</p>
    </Text>
  </div>
}
