import {parser} from "./parser"
import {coll} from "./props"
import {styleTags, tags as t} from "@lezer/highlight"
import {indentNodeProp, foldNodeProp, foldInside, LRLanguage, LanguageSupport} from "@codemirror/language"
import {clojureCompletionSources} from "./complete"

// The indentation follows lang-clojure (https://github.com/nextjournal/lang-clojure) by
// Andrea Amantini. Inside a list that starts with an operator or a special form, the
// following lines are indented two columns from the opening paren. Inside any other
// collection, they line up with the first element.
const headNodes = new Set(["NS", "DefLike", "Operator", "LetLike", "LetFn", "FnLike", "Catch"])

export const clojureLanguage = LRLanguage.define({
  name: "clojure",
  parser: parser.configure({
    props: [
      styleTags({
        "NS DefLike": t.definitionKeyword,
        "LetLike LetFn FnLike Catch SpecialForm": t.keyword,
        "Operator/Symbol": t.function(t.variableName),
        "VarName/Symbol LocalName/Symbol": t.definition(t.variableName),
        "Metadata/Symbol ConstructorPrefix": t.typeName,
        Symbol: t.variableName,
        Boolean: t.bool,
        Nil: t.null,
        Number: t.number,
        SymbolicValue: t.number,
        "Keyword ForLet KeywordPrefix": t.atom,
        "DocString/...": t.docString,
        "String StringContent \"\\\"\"": t.string,
        Character: t.character,
        "RegExp RegExp/String RegExp/String/StringContent RegExp/String/\"\\\"\"": t.regexp,
        LineComment: t.lineComment,
        "Discard!": t.comment,
        "ReaderTag": t.meta,
        "\"'\" \"`\" \"~\" \"~@\" \"@\" \"^\" \"#'\" \"#_\" \"#?\" \"#^\"": t.operator,
        "( )": t.paren,
        "[ ]": t.squareBracket,
        "{ }": t.brace
      }),
      indentNodeProp.add(type => {
        if (!type.prop(coll)) return () => 0
        return context => {
          let {node} = context
          let open = node.firstChild
          if (!open) return null
          let base = context.column(open.to)
          let head = open.nextSibling
          if (type.name == "List" && head && headNodes.has(head.type.name)) return base + 1
          return base
        }
      }),
      foldNodeProp.add({"Vector Map List": foldInside})
    ]
  }),
  languageData: {
    commentTokens: {line: ";;"},
    closeBrackets: {brackets: ["(", "[", "{", "\""]},
    wordChars: "-_!?*+<>=/.$%&"
  }
})

export function clojure() {
  return new LanguageSupport(clojureLanguage, clojureCompletionSources.map(source => clojureLanguage.data.of({autocomplete: source})))
}
