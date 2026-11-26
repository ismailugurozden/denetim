export type {
  AstExpr,
  AstField,
  EvidenceLockPrefix,
  RuleDomain,
  RuleNode,
  RulePack,
  SupersededStandardEntry
} from '@isohaccp/compiler-core';

import type { AstExpr, AstField, RuleDomain, RuleNode } from '@isohaccp/compiler-core';

export type DomainRuleNode<D extends RuleDomain> = RuleNode & { domain: D };

export const ast = {
  eq: (field: AstField, value: string | number | boolean): AstExpr => ({
    op: 'eq',
    field,
    value
  }),
  neq: (field: AstField, value: string | number | boolean): AstExpr => ({
    op: 'neq',
    field,
    value
  }),
  gte: (field: AstField, value: string | number): AstExpr => ({
    op: 'gte',
    field,
    value
  }),
  gt: (field: AstField, value: string | number): AstExpr => ({
    op: 'gt',
    field,
    value
  }),
  lte: (field: AstField, value: string | number): AstExpr => ({
    op: 'lte',
    field,
    value
  }),
  lt: (field: AstField, value: string | number): AstExpr => ({
    op: 'lt',
    field,
    value
  }),
  and: (...args: AstExpr[]): AstExpr => ({
    op: 'and',
    args
  }),
  or: (...args: AstExpr[]): AstExpr => ({
    op: 'or',
    args
  }),
  not: (arg: AstExpr): AstExpr => ({
    op: 'not',
    arg
  })
} as const;
