import {EditorState} from "@codemirror/state"
import {CompletionContext} from "@codemirror/autocomplete"
import {clojure, localCompletionSource, builtinCompletionSource} from "../dist/index.es.js"
import assert from "assert"

// Each test marks the cursor with a |.
function complete(source, docWithCursor, explicit = false) {
  let pos = docWithCursor.indexOf("|")
  let doc = docWithCursor.slice(0, pos) + docWithCursor.slice(pos + 1)
  let state = EditorState.create({doc, extensions: [clojure()]})
  let result = source(new CompletionContext(state, pos, explicit))
  return result && {from: result.from, labels: result.options.map(o => o.label), options: result.options}
}
const locals = doc => complete(localCompletionSource, doc)?.labels || []
const builtins = doc => complete(builtinCompletionSource, doc)?.labels || []

describe("local completion", () => {
  it("offers top-level definitions everywhere", () => {
    let labels = locals("(def limit 10)\n(defn helper [x] x)\n(defn main [] (h|))")
    assert.ok(labels.includes("limit"))
    assert.ok(labels.includes("helper"))
    assert.ok(labels.includes("main"))
  })

  it("offers function parameters inside the function", () => {
    let labels = locals("(defn area [width height] (* w|))")
    assert.deepEqual(labels.filter(l => l == "width" || l == "height"), ["width", "height"])
  })

  it("doesn't offer parameters outside the function", () => {
    let labels = locals("(defn area [width height] (* width height))\n(w|)")
    assert.ok(!labels.includes("width"))
    assert.ok(labels.includes("area"))
  })

  it("offers let bindings in the body, but not after the let", () => {
    assert.ok(locals("(let [total 1] (inc t|))").includes("total"))
    assert.ok(!locals("(do (let [total 1] total) (t|))").includes("total"))
  })

  it("offers earlier let bindings in later binding values", () => {
    let labels = locals("(let [a 1 b (inc a|)] b)")
    assert.ok(labels.includes("a"))
    assert.ok(!labels.includes("b"))
  })

  it("offers destructured names", () => {
    let labels = locals("(defn f [{:keys [name age] :as person} [x & more]] (n|))")
    for (let l of ["name", "age", "person", "x", "more"]) assert.ok(labels.includes(l), l)
    assert.ok(!labels.includes("&"))
  })

  it("offers loop, for and doseq bindings", () => {
    assert.ok(locals("(loop [i 0] (recur (inc i|)))").includes("i"))
    let labels = locals("(for [n nums :let [sq (* n n)] :when (odd? sq)] (s|))")
    assert.ok(labels.includes("n"))
    assert.ok(labels.includes("sq"))
    assert.ok(locals("(doseq [[k v] m] (println k|))").includes("v"))
  })

  it("offers the parameters of each arity only in that arity", () => {
    let doc = "(defn greet ([] (greet \"you\")) ([who] (str w|)))"
    assert.ok(locals(doc).includes("who"))
    assert.ok(!locals("(defn greet ([] (str w|)) ([who] who))").includes("who"))
  })

  it("offers fn names, letfn names and catch bindings", () => {
    assert.ok(locals("(fn fact [n] (* n (f|)))").includes("fact"))
    let labels = locals("(letfn [(twice [x] (* 2 x))] (t|))")
    assert.ok(labels.includes("twice"))
    assert.ok(!labels.includes("x"))
    assert.ok(locals("(try (f) (catch Exception ex (.getMessage e|)))").includes("ex"))
  })

  it("offers record constructors", () => {
    let labels = locals("(defrecord Point [x y])\n(defn origin [] (->|))")
    assert.ok(labels.includes("Point"))
    assert.ok(labels.includes("->Point"))
    assert.ok(labels.includes("map->Point"))
  })

  it("works in a function that isn't closed yet", () => {
    let labels = locals("(defn total [items]\n  (reduce + (map :price i|")
    assert.ok(labels.includes("items"))
    assert.ok(labels.includes("total"))
  })

  it("offers nothing in strings, comments or keywords, or while naming", () => {
    let none = doc => assert.equal(complete(localCompletionSource, doc), null, doc)
    none("(def x 1) \"x|\"")
    none("(def x 1) ; x|")
    none("(def x 1) :x|")
    none("(defn fo|)")
    none("(let [fo|] 1)")
  })
})

describe("builtin completion", () => {
  it("offers clojure.core functions, macros and special forms", () => {
    let labels = builtins("(ma|)")
    for (let l of ["map", "mapv", "reduce", "when", "cond", "if", "recur", "defn"]) assert.ok(labels.includes(l), l)
  })

  // Applies a completion to a stand-in for the editor view and returns the new text.
  function apply(docWithCursor, label, detail) {
    let pos = docWithCursor.indexOf("|")
    let doc = docWithCursor.slice(0, pos) + docWithCursor.slice(pos + 1)
    let state = EditorState.create({doc, selection: {anchor: pos}, extensions: [clojure()]})
    let result = builtinCompletionSource(new CompletionContext(state, pos, false))
    let option = result.options.find(o => o.label == label && o.detail == detail)
    let view = {state, dispatch(tr) { this.state = tr.state }}
    option.apply(view, option, result.from, pos)
    return view.state.doc.toString()
  }

  it("fills in a snippet inside the list that has been opened", () => {
    assert.equal(apply("(defn|)", "defn", "function"), "(defn name\n  [params]\n  )")
  })

  it("adds the parens when a snippet is typed without them", () => {
    assert.equal(apply("le|", "let", "bindings"), "(let [name value]\n  )")
  })

  it("offers each common snippet", () => {
    let all = complete(builtinCompletionSource, "(|)", true).options.filter(o => o.boost == -1).map(o => o.label)
    for (let l of ["defn", "fn", "let", "if", "cond", "loop", "recur", "ns", "doseq", "for", "defrecord", "try"]) assert.ok(all.includes(l), l)
  })

  it("offers clojure.string functions after its alias", () => {
    let labels = builtins("(ns my.app (:require [clojure.string :as s]))\n(s/jo|)")
    assert.ok(labels.includes("s/join"))
    assert.ok(labels.includes("clojure.string/join"))
    assert.ok(!labels.includes("str/join"))
  })

  it("offers nothing in strings or comments", () => {
    assert.equal(complete(builtinCompletionSource, "\"ma|\""), null)
    assert.equal(complete(builtinCompletionSource, ";; ma|"), null)
  })

  it("offers nothing without a word unless asked", () => {
    assert.equal(complete(builtinCompletionSource, "(map inc |)"), null)
    assert.ok(complete(builtinCompletionSource, "(map inc |)", true).labels.includes("map"))
  })
})
