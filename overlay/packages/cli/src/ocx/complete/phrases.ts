import { normalizeWord } from "./prose"
import type { Snapshot } from "./predictor"

// Common prompt continuations. Without these, next-word suggestions require a
// learned bigram, which means a fresh install cannot predict "to" after "I want"
// or "tests" after "run the". Counts are enough to establish evidence; they are
// not corpus measurements.
const PHRASES = `
the code
the tests
the project
the file
the function
the component
the error
the issue
the changes
the repository
the config
the server
the client
the database
the query
the schema
the response
the request
the api
the ui
the tui
the cli
the current code
the current implementation
the current tests
the current behavior
the current file
the current project
run the tests
run the test
run the build
run the command
run the script
run the project
run the app
run the server
fix the bug
fix the error
fix the tests
fix the build
fix the issue
fix the code
fix the type
fix the lint
add a test
add a feature
add a function
add a component
add a file
add a flag
add support
add the dependency
add a check
add a comment
update the tests
update the docs
update the code
update the config
update the dependency
update the file
update the function
create a test
create a function
create a component
create a file
create a new
create the
implement the feature
implement a feature
implement the function
implement a function
implement the change
implement a test
refactor the code
refactor the function
refactor the component
review the changes
review the code
review the diff
review the tests
review the implementation
show me the diff
show me the code
show me the file
show me the changes
show me how
show me why
I want to
I need to
I would like to
can you help
can you explain
can you fix
can you add
can you review
can you run
can you check
can you show
please help
please fix
please add
please review
please run
please check
please explain
please update
make sure
make the
make a
make it
make this
is there
are there
is the
are the
is this
is that
is not
is a
is an
what is
what are
why is
why does
how do
how does
how can
how to
where is
where are
when is
which is
which one
in the
on the
for the
with the
to the
from the
of the
do not
does not
should be
should we
should i
will be
can be
we need
we should
we can
you can
you should
it is
it should
they are
look at
look into
find the
find a
find all
check the
check if
ensure the
ensure that
try to
start by
continue with
keep the
stop the
error in
error on
bug in
issue with
problem with
tests for
tests are
tests pass
tests fail
`

const bigrams = new Map<string, number>()
const trigrams = new Map<string, number>()
for (const phrase of PHRASES.trim().split("\n")) {
  const words = phrase.split(" ").map(normalizeWord)
  for (let index = 0; index < words.length; index++) {
    if (index > 0) {
      const key = `${words[index - 1]}\0${words[index]}`
      bigrams.set(key, (bigrams.get(key) ?? 0) + 2)
    }
    if (index > 1) {
      const key = `${words[index - 2]}\0${words[index - 1]}\0${words[index]}`
      trigrams.set(key, (trigrams.get(key) ?? 0) + 2)
    }
  }
}

export const phraseSnapshot: Snapshot = {
  version: 1,
  words: [],
  bigrams: [...bigrams],
  trigrams: [...trigrams],
  forms: [],
  seen: [],
}

function mergeRows(base: readonly [string, number][], learned: readonly [string, number][]): [string, number][] {
  const merged = new Map(base)
  for (const [key, count] of learned) merged.set(key, (merged.get(key) ?? 0) + count)
  return [...merged]
}

/** Adds the bundled phrase evidence to a learned snapshot without persisting it. */
export function withPhrasePrior(snapshot: Snapshot): Snapshot {
  return {
    ...snapshot,
    bigrams: mergeRows(phraseSnapshot.bigrams, snapshot.bigrams),
    trigrams: mergeRows(phraseSnapshot.trigrams, snapshot.trigrams),
  }
}
