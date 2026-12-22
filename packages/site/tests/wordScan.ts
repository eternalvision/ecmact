import ts from 'typescript';
import type { WidgetSetRow } from '@site/content/widgetSet';
import { sourcePath, type Sources } from '@tests/widgetGuards';

/**
 * The name of the record of default words in the source of a widget: a `const` object whose keys are the names of the
 * word attributes and whose values are literals (PL8).
 */
export const wordRecordName = 'wordDefaults';

/**
 * The name of the record of sample and template data in the source of a widget (D202): a `const` whose value is an
 * object or an array literal. The scan does not read it, because what stands there is data that the widget shows as
 * invented (D138), not a word of the widget.
 */
export const sampleRecordName = 'sampleData';

/** The properties and assignments whose value a visitor or a screen reader meets as words. */
const wordKey =
  /^(?:label|name|title|alt|placeholder|heading|caption|textContent|innerText|ariaLabel|aria-(?:label|valuetext|description|roledescription|placeholder)|(?!(?:class|local|node|tag|animation|timeZone)Name$)\w+(?:Name|Text|Label))$/;

/** A literal that reads as a sentence wherever it stands: a capital first letter and a second word. */
const sentence = /^\p{Lu}[\p{L}'’]* \p{L}/u;

/** Words written inside markup. */
const markup = />[^<>{}]*\p{L}{2}[^<>{}]*<|\b(?:aria-label|title|alt|placeholder)="[^"$]*\p{L}/u;

/** The text of a literal or of a part of a template, or `undefined` for another node. */
const literalText = (node: ts.Node) =>
  ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)
    ? node.text
    : undefined;

/**
 * Lists the literals that can become the value of an expression: through branches, fallbacks, joins, templates,
 * arrays, the arguments of a call and what a function returns.
 *
 * @param node - The expression.
 * @returns The literals.
 */
const literalsOf = (node: ts.Node): string[] => {
  const text = literalText(node);
  if (text !== undefined) return [text];
  if (ts.isTemplateExpression(node))
    return [
      node.head.text,
      ...node.templateSpans.flatMap((span) => [...literalsOf(span.expression), span.literal.text]),
    ];
  if (ts.isConditionalExpression(node))
    return [...literalsOf(node.whenTrue), ...literalsOf(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const kind = node.operatorToken.kind;
    const joins = [
      ts.SyntaxKind.PlusToken,
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.QuestionQuestionToken,
    ].includes(kind);
    if (joins) return [...literalsOf(node.left), ...literalsOf(node.right)];
    return kind === ts.SyntaxKind.AmpersandAmpersandToken ? literalsOf(node.right) : [];
  }
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node))
    return literalsOf(node.expression);
  if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(literalsOf);
  if (ts.isCallExpression(node)) return node.arguments.flatMap(literalsOf);
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    if (!ts.isBlock(node.body)) return literalsOf(node.body);
    const returned: string[] = [];
    /**
     * Gathers the literals of the `return` statements of a body.
     *
     * @param child - A node of the body.
     */
    const walk = (child: ts.Node) => {
      if (ts.isReturnStatement(child) && child.expression)
        returned.push(...literalsOf(child.expression));
      else if (!ts.isFunctionLike(child)) ts.forEachChild(child, walk);
    };
    ts.forEachChild(node.body, walk);
    return returned;
  }
  return [];
};

/**
 * Reads the record of default words and every word that is written outside it.
 *
 * @param source - The source of a widget.
 * @returns The record, or `undefined` without one, and the words outside it.
 */
export const readWords = (source: string) => {
  const file = ts.createSourceFile('widget.ts', source, ts.ScriptTarget.Latest, true);
  const factories = new Set<string>();
  let record: Record<string, string> | undefined;
  let recordNode: ts.Node | undefined;
  const sampleNodes = new Set<ts.Node>();
  const found = new Set<string>();

  /**
   * Keeps the texts that hold a letter.
   *
   * @param texts - The literals.
   */
  const keep = (texts: string[]) => {
    texts.filter((text) => /\p{L}/u.test(text)).forEach((text) => found.add(text));
  };

  /**
   * Reads the factories of `tags` and the record, before the words are looked for.
   *
   * @param node - A node of the source.
   */
  const declare = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.initializer) {
      if (ts.isObjectBindingPattern(node.name) && node.initializer.getText() === 'tags')
        node.name.elements.forEach((element) => factories.add(element.name.getText()));
      if (node.name.getText() === sampleRecordName) {
        let value: ts.Expression = node.initializer;
        while (ts.isAsExpression(value) || ts.isSatisfiesExpression(value))
          value = value.expression;
        if (ts.isObjectLiteralExpression(value) || ts.isArrayLiteralExpression(value))
          sampleNodes.add(value);
      }
      if (node.name.getText() === wordRecordName) {
        let value: ts.Expression = node.initializer;
        while (ts.isAsExpression(value) || ts.isSatisfiesExpression(value))
          value = value.expression;
        if (ts.isObjectLiteralExpression(value)) {
          recordNode = value;
          record = Object.fromEntries(
            value.properties.flatMap((property) =>
              ts.isPropertyAssignment(property) && ts.isStringLiteralLike(property.initializer)
                ? [[property.name.getText().replace(/^['"]|['"]$/g, ''), property.initializer.text]]
                : [],
            ),
          );
        }
      }
    }
    ts.forEachChild(node, declare);
  };

  /**
   * Looks for words in a node and everything under it.
   *
   * @param node - A node of the source.
   */
  const visit = (node: ts.Node) => {
    if (
      node === recordNode ||
      sampleNodes.has(node) ||
      ts.isImportDeclaration(node) ||
      ts.isTypeNode(node)
    )
      return;
    const text = literalText(node);
    if (text !== undefined && (sentence.test(text) || markup.test(text))) found.add(text);
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText();
      const args = [...node.arguments];
      if (factories.has(callee) || callee.startsWith('tags.'))
        keep(
          args
            .filter((arg, index) => index > 0 || !ts.isObjectLiteralExpression(arg))
            .flatMap(literalsOf),
        );
      else if (callee === 'svg') keep(args.slice(2).flatMap(literalsOf));
      else if (/\.(?:append|prepend|replaceChildren|createTextNode)$/.test(callee))
        keep(args.flatMap(literalsOf));
      else if (callee.endsWith('.setAttribute') && args.length > 1) {
        const name = literalText(args[0]!);
        if (name !== undefined && wordKey.test(name)) keep(literalsOf(args[1]!));
      }
    }
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText().replace(/^['"]|['"]$/g, '');
      if (wordKey.test(name)) keep(literalsOf(node.initializer));
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      wordKey.test(node.left.name.text) &&
      node.left.name.text !== 'name'
    )
      keep(literalsOf(node.right));
    ts.forEachChild(node, visit);
  };

  declare(file);
  visit(file);
  return { record, outside: [...found] };
};

/**
 * Finds what is wrong with the words of the widgets of the set (S08): a default that differs from the row, a word
 * attribute that only one of the two has, and a visible word or an accessible name written outside the record.
 *
 * @param rows - The rows.
 * @param files - The sources.
 * @returns One sentence for each problem.
 */
export const wordProblems = (rows: WidgetSetRow[], files: Sources) =>
  rows.flatMap((row) => {
    const { record = {}, outside } = readWords(files[sourcePath(row.tag)] ?? '');
    const listed = Object.fromEntries(row.words.map((word) => [word.name, word.default]));
    return [
      ...Object.entries(listed).flatMap(([name, text]) => {
        if (!Object.hasOwn(record, name)) return [`${row.tag}: ${name} is not in the record`];
        return record[name] === text ? [] : [`${row.tag}: ${name} differs from the row`];
      }),
      ...Object.keys(record)
        .filter((name) => !Object.hasOwn(listed, name))
        .map((name) => `${row.tag}: ${name} is not in the row`),
      ...outside.map((text) => `${row.tag}: "${text}" is written outside the record`),
    ];
  });
