import {syntaxTree} from "@codemirror/language"
import {snippetCompletion} from "@codemirror/autocomplete"
import {specialForms, coreMacros, coreFunctions, coreVars, stringFunctions, setFunctions} from "./builtins"

// A Clojure symbol, such as `map`, `swap!`, `->>` or `str/join`.
const Identifier = /^[^\s()\[\]{}",;`~@^\\:#'][^\s()\[\]{}",;`~@^\\]*$/

// The cursor is in one of these when it is typing a symbol.
const wordNodes = new Set(["Symbol", "SpecialForm", "DefLike", "NS", "LetLike", "LetFn", "FnLike", "Catch"])

// Nothing is offered inside these, or while a new name is being typed.
const dontComplete = new Set([
  "String", "StringContent", "RegExp", "Character", "LineComment", "Discard",
  "Keyword", "ForLet", "Number", "VarName", "LocalName"
])

function inNode(node, names) {
  for (let cur = node; cur; cur = cur.parent) if (names.has(cur.name)) return true
  return false
}

const builtinOptions = [
  ...specialForms.map(label => ({label, type: "keyword", detail: "special form"})),
  ...coreMacros.map(label => ({label, type: "keyword", detail: "macro"})),
  ...coreFunctions.map(label => ({label, type: "function"})),
  ...coreVars.map(label => ({label, type: "variable"}))
]

// Each snippet is written without its outer parens. If the word being completed
// follows an open paren, the snippet goes inside it as it is. Otherwise the parens
// are added around it.
const snippetSpecs = [
  ["defn", "function", "defn ${name}\n\t[${params}]\n\t${}"],
  ["defn", "function with docstring", "defn ${name}\n\t\"${docstring}\"\n\t[${params}]\n\t${}"],
  ["defn-", "private function", "defn- ${name}\n\t[${params}]\n\t${}"],
  ["defn", "multi-arity function", "defn ${name}\n\t([${params}]\n\t ${})\n\t([${more-params}]\n\t ${})"],
  ["def", "var", "def ${name} ${value}"],
  ["fn", "anonymous function", "fn [${params}]\n\t${}"],
  ["let", "bindings", "let [${name} ${value}]\n\t${}"],
  ["if", "conditional", "if ${test}\n\t${then}\n\t${else}"],
  ["if-let", "conditional binding", "if-let [${name} ${value}]\n\t${then}\n\t${else}"],
  ["when", "conditional", "when ${test}\n\t${}"],
  ["when-let", "conditional binding", "when-let [${name} ${value}]\n\t${}"],
  ["cond", "conditional", "cond\n\t${test} ${result}\n\t:else ${default}"],
  ["case", "conditional", "case ${expr}\n\t${value} ${result}\n\t${default}"],
  ["condp", "conditional", "condp ${=} ${expr}\n\t${value} ${result}\n\t${default}"],
  ["loop", "loop with recur", "loop [${name} ${init}]\n\t(if ${test}\n\t\t${result}\n\t\t(recur ${next}))"],
  ["recur", "loop again", "recur ${}"],
  ["doseq", "loop for side effects", "doseq [${item} ${coll}]\n\t${}"],
  ["dotimes", "loop n times", "dotimes [${i} ${n}]\n\t${}"],
  ["for", "list comprehension", "for [${item} ${coll}]\n\t${}"],
  ["ns", "namespace", "ns ${name}\n\t(:require [${clojure.string} :as ${str}])"],
  ["defrecord", "record", "defrecord ${Name} [${fields}]"],
  ["defprotocol", "protocol", "defprotocol ${Name}\n\t(${method} [${this}])"],
  ["defmulti", "multimethod", "defmulti ${name} ${dispatch-fn}"],
  ["defmethod", "multimethod implementation", "defmethod ${name} ${dispatch-value}\n\t[${params}]\n\t${}"],
  ["try", "try / catch", "try\n\t${}\n\t(catch Exception ${e}\n\t\t${})"],
  ["->", "thread first", "-> ${x}\n\t${}"],
  ["->>", "thread last", "->> ${coll}\n\t${}"]
]

const snippetsInParens = snippetSpecs.map(([label, detail, body]) =>
  snippetCompletion(body, {label, detail, type: "keyword", boost: -1}))
const snippetsWithParens = snippetSpecs.map(([label, detail, body]) =>
  snippetCompletion("(" + body + ")", {label, detail, type: "keyword", boost: -1}))

/// Completes special forms, clojure.core names and snippets. After an alias
/// required in the `ns` form for clojure.string or clojure.set (such as `str/`),
/// it offers that namespace's functions.
export function builtinCompletionSource(context) {
  let inner = syntaxTree(context.state).resolveInner(context.pos, -1)
  if (inNode(inner, dontComplete)) return null
  let word = wordAt(context, inner)
  if (!word) return null
  let afterParen = context.state.sliceDoc(word.from - 1, word.from) == "("
  let options = builtinOptions.concat(afterParen ? snippetsInParens : snippetsWithParens)
  for (let [alias, names] of requiredAliases(context.state)) {
    for (let name of names) options.push({label: alias + "/" + name, type: "function"})
  }
  return {from: word.from, options, validFor: Identifier}
}

function wordAt(context, inner) {
  if (wordNodes.has(inner.name) && inner.to - inner.from < 60) {
    let text = context.state.sliceDoc(inner.from, context.pos)
    if (Identifier.test(text)) return {from: inner.from}
  }
  return context.explicit ? {from: context.pos} : null
}

const aliasNamespaces = {"clojure.string": stringFunctions, "clojure.set": setFunctions}

// Finds `[clojure.string :as str]` in the ns form. The full namespace name
// works too, so `clojure.string/join` is always offered.
function requiredAliases(state) {
  let result = Object.entries(aliasNamespaces)
  let top = syntaxTree(state).topNode.firstChild
  if (!top || top.name != "List" || !top.getChild("NS")) return result
  let text = state.sliceDoc(top.from, top.to)
  for (let m of text.matchAll(/\[\s*(clojure\.(?:string|set))\b[^\]]*?:as\s+([^\s\]\)]+)/g)) {
    result.push([m[2], aliasNamespaces[m[1]]])
  }
  return result
}

const defTypes = {
  def: "variable", defonce: "variable", deftest: "function", defcard: "variable",
  defmulti: "function", defprotocol: "interface", defstruct: "class", definterface: "interface",
  defn: "function", "defn-": "function", defmacro: "keyword", definline: "function",
  defrecord: "class", deftype: "class"
}

// Names defined with def, defn and the like in the file. These are offered
// everywhere in the file. A defrecord also defines its ->Name and map->Name
// constructors.
function topLevelNames(state) {
  let options = []
  let doc = state.doc
  for (let form = syntaxTree(state).topNode.firstChild; form; form = form.nextSibling) {
    if (form.name != "List") continue
    let defLike = form.getChild("DefLike") || form.getChild("Meta")?.getChild("DefLike")
    let varName = form.getChild("VarName") || form.getChild("Meta")?.getChild("VarName")
    if (!defLike || !varName) continue
    let kind = doc.sliceString(defLike.from, defLike.to)
    let symbol = varName.getChild("Symbol")
    if (!symbol) continue
    let label = doc.sliceString(symbol.from, symbol.to)
    let type = defTypes[kind] || "variable"
    options.push({label, type, range: [symbol.from, symbol.to]})
    if (kind == "defrecord") {
      options.push({label: "->" + label, type: "function", range: [symbol.from, symbol.to]})
      options.push({label: "map->" + label, type: "function", range: [symbol.from, symbol.to]})
    }
  }
  return options
}

const skipped = new Set(["(", ")", "[", "]", "{", "}", "LineComment", "Discard"])

function children(node) {
  let result = []
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (!skipped.has(child.name)) result.push(child)
  }
  return result
}

// Every local name inside a binding form, such as the names in
// `{:keys [a b] :as m}`.
function namesIn(node, pos, add) {
  if (node.name == "LocalName") {
    if (node.to < pos) add(node)
  } else if (node.name == "Vector" || node.name == "Map" || node.name == "Meta") {
    for (let child of children(node)) namesIn(child, pos, add)
  }
}

// In `[a 1 b (inc a)]`, each name is in scope once its value has ended.
// In a for or doseq, `:let [...]` adds more bindings in the same way.
function namesInBindings(vector, pos, add) {
  let items = children(vector)
  for (let i = 0; i < items.length; i += 2) {
    let pattern = items[i], value = items[i + 1]
    if (pattern.name == "ForLet") {
      if (value && value.name == "Vector") namesInBindings(value, pos, add)
    } else if (!value || value.to <= pos) {
      namesIn(pattern, pos, add)
    }
  }
}

// Collects the local names bound by one list: a let or loop's bindings, a fn,
// defn or arity's parameters, a fn's own name, a catch's exception, a
// defrecord's fields, or a letfn's functions.
function localNamesOf(list, pos, add) {
  let items = children(list)
  let head = items[0] ? items[0].name : ""
  for (let i = 0; i < items.length; i++) {
    let item = items[i]
    if (item.name == "LocalName") {
      if (item.to < pos) add(item)
    } else if (item.name == "Vector") {
      if (head == "LetLike" && i == 1) namesInBindings(item, pos, add)
      else if (head == "LetFn" && i == 1) {
        for (let spec of children(item)) {
          let name = spec.name == "List" && children(spec)[0]
          if (name && name.name == "LocalName") add(name)
        }
      } else namesIn(item, pos, add)
    }
  }
}

/// Completes the names defined in the file. Local names (let bindings, loop
/// bindings, fn parameters and destructured names) are offered only inside
/// the form that binds them, after the place they are bound.
export function localCompletionSource(context) {
  let inner = syntaxTree(context.state).resolveInner(context.pos, -1)
  if (inNode(inner, dontComplete)) return null
  let word = wordAt(context, inner)
  if (!word) return null
  let doc = context.state.doc
  let seen = new Set()
  let options = []
  let add = (label, type) => {
    if (label == "&" || label == "_" || seen.has(label)) return
    seen.add(label)
    options.push({label, type})
  }
  for (let node = inner; node; node = node.parent) {
    if (node.name != "List") continue
    localNamesOf(node, context.pos, n => {
      if (n.from <= context.pos && context.pos <= n.to) return
      add(doc.sliceString(n.from, n.to), "variable")
    })
  }
  for (let option of topLevelNames(context.state)) {
    if (option.range[0] <= context.pos && context.pos <= option.range[1]) continue
    add(option.label, option.type)
  }
  return {from: word.from, options, validFor: Identifier}
}

export const clojureCompletionSources = [localCompletionSource, builtinCompletionSource]
