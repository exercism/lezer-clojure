# @nextjournal/lezer-clojure [![NPM version](https://img.shields.io/npm/v/@nextjournal/lezer-clojure.svg)](https://www.npmjs.com/package/@nextjournal/lezer-clojure)

## Exercism's fork

This is Exercism's fork of [nextjournal/lezer-clojure](https://github.com/nextjournal/lezer-clojure), by Martin Kavalar and Andrea Amantini at Nextjournal.
Exercism uses it in the Clojure editor on [exercism.org](https://exercism.org).
It is published on npm as `@exercism/codemirror-lang-clojure`.
Our changes are on the `exercism` branch, and the `main` branch follows upstream.
Below this section, the README is upstream's.

The fork turns the grammar into a full CodeMirror 6 language package, with highlighting, indentation, folding and autocompletion.
The highlighting and indentation come from [nextjournal/lang-clojure](https://github.com/nextjournal/lang-clojure) by Andrea Amantini.
Both projects are licensed under the ISC licence, and so is this fork.

The grammar has nodes for the names bound by a form, so the editor can highlight them and offer them as completions:

- `defn`, `defn-`, `defmacro` and `definline` have their parameters marked, including each arity of a multi-arity function.
- `let`, `loop`, `for`, `doseq`, `when-let`, `if-let` and the other binding macros have their bindings marked, including `:let` inside `for` and `doseq`.
- `fn` has its name and parameters marked, `letfn` its functions, `catch` its exception, and `defrecord` and `deftype` their fields.
- Destructuring works in all of these, for example `[{:keys [a b] :as m} & more]`.
- Special forms and the core macros (`if`, `when`, `cond`, `->` and so on) are highlighted as keywords when they start a list. Other symbols that start a list are highlighted as function calls.

If a form does not have the shape expected by the grammar (for example while it is still being typed), it parses as a plain list.

The completion offers:

- special forms, and the public functions, macros and vars of `clojure.core`.
- snippets for `defn`, `fn`, `let`, `if`, `when`, `cond`, `case`, `loop`, `doseq`, `for`, `ns`, `defrecord`, `defprotocol`, `defmulti`, `defmethod`, `try` and the threading macros. If the word follows an open paren, the snippet goes inside that paren. Otherwise the snippet includes its own parens.
- the names defined with `def`, `defn` and the like anywhere in the file, and the `->Name` and `map->Name` constructors of each record.
- local names (bindings and parameters) inside the form that binds them, once they are bound.
- `clojure.string` and `clojure.set` functions, both with the full namespace (`clojure.string/join`) and with the alias given in the `ns` form (`str/join`).

It offers nothing inside strings, comments, keywords or numbers, or while a new name is being typed.

The lists in `src/builtins.js` come from the public vars of Clojure 1.12.7.

### Install and use

To install it, run:

```sh
npm install @exercism/codemirror-lang-clojure
```

Then add `clojure()` to the editor's extensions:

```js
import {EditorView, basicSetup} from "codemirror"
import {clojure} from "@exercism/codemirror-lang-clojure"

new EditorView({
  doc: "(defn hello [name]\n  (str \"Hello, \" name))",
  extensions: [basicSetup, clojure()],
  parent: document.body
})
```

The package also exports `parser` (the Lezer parser), `clojureLanguage`, the two completion sources (`localCompletionSource` and `builtinCompletionSource`) and the lists of `builtins`.

### Building and testing

Run `npm install`, then `npm run build` to build the parser and the package, and `npm test` to run the tests. The grammar tests are in `test/*.txt`, and the completion and language tests are in `test/test-completion.js` and `test/test-language.js`.

### Contributing

Contributions to this fork follow the Exercism [Code of Conduct](https://exercism.org/docs/using/legal/code-of-conduct).
Please read about how to [contribute to Exercism](https://exercism.org/docs/building).

---

This is a Clojure grammar for the
[lezer](https://lezer.codemirror.net/) parser system.

The code is licensed under an ISC license.

# Dev

To watch & test, with [entr](http://eradman.com/entrproject/) installed run `npm run watch`

# Previous Package Name

This package has been previously released (unscoped) as [lezer-clojure](https://www.npmjs.com/package/lezer-clojure).
