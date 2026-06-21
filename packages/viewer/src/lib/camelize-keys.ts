import camelCase from 'lodash.camelcase'
import isPlainObject from 'lodash.isplainobject'

type CamelCaseKey<T extends string> = T extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<CamelCaseKey<Tail>>}`
  : T extends `${infer Head}-${infer Tail}`
    ? `${Head}${Capitalize<CamelCaseKey<Tail>>}`
    : T

export type CamelizeKeys<T> =
  T extends Array<infer U>
    ? CamelizeKeys<U>[]
    : T extends object
      ? { [K in keyof T as K extends string ? CamelCaseKey<K> : K]: CamelizeKeys<T[K]> }
      : T

export function camelizeKeys<T>(value: T): CamelizeKeys<T> {
  if (Array.isArray(value)) {
    return value.map(item => camelizeKeys(item)) as CamelizeKeys<T>
  }

  if (!isPlainObject(value)) {
    return value as CamelizeKeys<T>
  }

  const plainObject = value as Record<string, unknown>
  const entries = Object.entries(plainObject).map(([key, item]) => [camelCase(key), camelizeKeys(item)])
  return Object.fromEntries(entries) as CamelizeKeys<T>
}
