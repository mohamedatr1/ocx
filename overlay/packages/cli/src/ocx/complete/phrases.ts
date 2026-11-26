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
I want to
I want to
I want to implement
I want to add
I want to fix
I want to update
I want to run
I want to review
I want to create
I want to refactor
I want to test
I want to know
I want to understand
I need to
I need to
I need to implement
I need to add
I need to fix
I need to update
I need to run
I need to review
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
make sure the tests
make sure it works
make sure the code
make sure to
I need you to
I want you to
can you please
please make sure
take a look at
let me know
explain the code
explain how
test the code
write a test
write the code
open the file
read the file
give me an example
fix this issue
fix this bug
fix these tests
check the tests
check the code
update the readme
update the changelog
remove the unused
keep in mind
try again
start with
continue from
what do you think
how about
is it
is this correct
is it possible
why did
why is this
where should
which file
should we
should i
do you think
do you know
does it
did you
can we
could you
would you
will this
will it
are you
are we
have you
has this
was it
were there
there is a
there are two
this is a
this is the
that is a
these are the
those are the
the first
the second
the last
the next
the only
the same
the best
the correct
the wrong
the missing
the new
the old
the relevant
the following
the whole
the entire
the rest
the diff
the output
the result
the solution
the problem
the cause
the fix
the change
the update
the patch
the commit
the branch
the merge
the conflict
the package
the library
the framework
the compiler
the runtime
the method
the class
the module
the import
the type
the interface
the parameter
the argument
the return
the value
the variable
the property
the option
the flag
the command
the script
the endpoint
the route
the handler
the middleware
the token
the secret
the password
the key
the cache
the log
the warning
the message
the stack
the trace
the line
the path
the directory
the folder
the repo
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
