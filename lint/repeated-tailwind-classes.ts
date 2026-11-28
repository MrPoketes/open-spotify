import {
  flattenClassLists,
  type FileAnalysis,
  type IndexedClassList,
} from "./duplicate-code-tokens.ts"
import { tailwindClasses } from "./tailwind-classes.ts"

// AGENTS.md rule 4 extracts shared code on its third copy, so a short run of
// classes is reported once it reaches a third file.
export const minRepeatedTailwindClasses = 5
const minFilesWithRepeatedClasses = 3

interface RepeatedClassRun {
  readonly classes: ReadonlyArray<string>
  readonly locations: ReadonlyArray<IndexedClassList>
  readonly files: ReadonlySet<string>
}

export const sharedClasses = (left: ReadonlySet<string>, right: ReadonlySet<string>) =>
  new Set([...left].filter((className) => right.has(className)))

const runKey = (classes: ReadonlySet<string>) => [...classes].toSorted().join(" ")

// Short groups of plain layout utilities (`flex items-center gap-2 px-3`) are
// how Tailwind is meant to be written; a run worth extracting carries a state
// variant or an arbitrary value that someone chose deliberately.
const isDeliberateClass = (className: string) =>
  tailwindClasses(className).some(
    (parsed) => parsed.variants.length > 0 || parsed.utility.includes("["),
  )

function addCandidate(candidates: Map<string, ReadonlySet<string>>, classes: ReadonlySet<string>) {
  if (classes.size >= minRepeatedTailwindClasses) {
    candidates.set(runKey(classes), classes)
  }
}

function sharedBetweenFiles(
  classLists: ReadonlyArray<IndexedClassList>,
): ReadonlyArray<ReadonlySet<string>> {
  const shared = new Map<string, ReadonlySet<string>>()
  for (const [first, left] of classLists.entries()) {
    for (const right of classLists.slice(first + 1)) {
      if (left.file !== right.file) {
        addCandidate(shared, sharedClasses(left.classList.classes, right.classList.classes))
      }
    }
  }
  return [...shared.values()]
}

// A run in three files lies inside the intersection of one class list from
// each of them, so intersecting every pairwise run once more with every class
// list finds all such runs, including ones no two lists share exactly.
function sharedBetweenThreeLists(
  classLists: ReadonlyArray<IndexedClassList>,
): ReadonlyArray<ReadonlySet<string>> {
  const shared = new Map<string, ReadonlySet<string>>()
  for (const pairRun of sharedBetweenFiles(classLists)) {
    for (const { classList } of classLists) {
      addCandidate(shared, sharedClasses(pairRun, classList.classes))
    }
  }
  return [...shared.values()]
}

function locateRun(
  classes: ReadonlySet<string>,
  classLists: ReadonlyArray<IndexedClassList>,
): RepeatedClassRun {
  const locations = classLists.filter(({ classList }) =>
    [...classes].every((className) => classList.classes.has(className)),
  )
  return {
    classes: [...classes].toSorted(),
    locations,
    files: new Set(locations.map((location) => location.file)),
  }
}

// A smaller run found in exactly the same files as a larger one is part of
// the same copy, so only the larger one is reported.
const isPartOfLargerRun = (run: RepeatedClassRun, runs: ReadonlyArray<RepeatedClassRun>) =>
  runs.some(
    (other) =>
      other.classes.length > run.classes.length &&
      other.files.size === run.files.size &&
      run.classes.every((className) => other.classes.includes(className)),
  )

const formatRun = (run: RepeatedClassRun) =>
  `Tailwind classes repeated in ${run.files.size} files (${run.classes.join(" ")}): ${run.locations
    .map((location) => `${location.file}:${location.classList.line}`)
    .join(", ")}`

export function findRepeatedClassRuns(
  analyses: ReadonlyMap<string, FileAnalysis>,
): ReadonlyArray<string> {
  const classLists = flattenClassLists(analyses)
  const runs = sharedBetweenThreeLists(classLists)
    .filter((classes) => [...classes].some(isDeliberateClass))
    .map((classes) => locateRun(classes, classLists))
    .filter((run) => run.files.size >= minFilesWithRepeatedClasses)
  return runs.filter((run) => !isPartOfLargerRun(run, runs)).map(formatRun)
}
