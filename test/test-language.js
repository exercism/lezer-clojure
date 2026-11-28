import {EditorState} from "@codemirror/state"
import {getIndentation, foldable} from "@codemirror/language"
import {highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"
import {clojure, clojureLanguage} from "../dist/index.es.js"
import assert from "assert"

const state = doc => EditorState.create({doc, extensions: [clojure()]})

// The indentation of a new line inserted at the end of the document.
const indentAfter = doc => getIndentation(state(doc), doc.length)

describe("indentation", () => {
  it("indents the body of a defn, let or call by two columns", () => {
    assert.equal(indentAfter("(defn f [x]\n"), 2)
    assert.equal(indentAfter("(defn f [x]\n  (let [y x]\n"), 4)
    assert.equal(indentAfter("(map inc\n"), 2)
  })

  it("lines up the items of a vector or map", () => {
    assert.equal(indentAfter("(let [a 1\n"), 6)
    assert.equal(indentAfter("{:a 1\n"), 1)
  })

  it("leaves top-level forms unindented", () => {
    assert.equal(indentAfter("(def x 1)\n"), 0)
  })
})

describe("folding", () => {
  it("folds a list", () => {
    let s = state("(defn f [x]\n  (inc x))")
    assert.deepEqual(foldable(s, 0, 11), {from: 1, to: s.doc.length - 1})
  })
})

describe("highlighting", () => {
  const classes = tagHighlighter([
    {tag: t.definitionKeyword, class: "defkw"},
    {tag: t.keyword, class: "kw"},
    {tag: t.function(t.variableName), class: "call"},
    {tag: t.definition(t.variableName), class: "def"},
    {tag: t.string, class: "str"},
    {tag: t.number, class: "num"},
    {tag: t.atom, class: "atom"},
    {tag: t.lineComment, class: "comment"},
    {tag: t.typeName, class: "type"}
  ])
  function highlights(doc) {
    let tree = clojureLanguage.parser.parse(doc), out = []
    highlightTree(tree, classes, (from, to, cls) => out.push(doc.slice(from, to) + ":" + cls))
    return out
  }

  it("marks definitions, keywords, calls and literals", () => {
    let h = highlights('(defn f [^String x] (if (= x "a") :yes 1)) ; done')
    for (let want of ["defn:defkw", "f:def", "String:type", "x:def", "if:kw", "=:call", "\"a\":str", ":yes:atom", "1:num", "; done:comment"]) {
      assert.ok(h.includes(want), want + " in " + h.join(" "))
    }
  })
})
