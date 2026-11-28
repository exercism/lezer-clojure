import {LRParser} from "@lezer/lr"
import {NodeProp} from "@lezer/common"
import {LRLanguage, LanguageSupport} from "@codemirror/language"
import {CompletionContext, CompletionResult} from "@codemirror/autocomplete"

export const parser: LRParser

export const props: {
  coll: NodeProp<boolean>
  prefixColl: NodeProp<boolean>
  prefixEdge: NodeProp<boolean>
  sameEdge: NodeProp<boolean>
  prefixContainer: NodeProp<boolean>
}

/// The Clojure language, with highlighting, indentation and folding.
export const clojureLanguage: LRLanguage

/// Clojure language support, with completion.
export function clojure(): LanguageSupport

/// Completes the names defined in the file, with local names in scope only.
export function localCompletionSource(context: CompletionContext): CompletionResult | null

/// Completes special forms, clojure.core names, snippets, and clojure.string
/// and clojure.set functions after their alias.
export function builtinCompletionSource(context: CompletionContext): CompletionResult | null

export const builtins: {
  specialForms: readonly string[]
  coreMacros: readonly string[]
  coreFunctions: readonly string[]
  coreVars: readonly string[]
  stringFunctions: readonly string[]
  setFunctions: readonly string[]
}
