import { ToolCallDelta } from '../../types/llm/response'

import {
  ResponseGenerator,
  ResponseGeneratorParams,
} from './responseGenerator'

function makeGenerator(): ResponseGenerator {
  return new ResponseGenerator({} as unknown as ResponseGeneratorParams)
}

function merge(
  deltas: ToolCallDelta[],
  existing: Record<number, ToolCallDelta> = {},
): Record<number, ToolCallDelta> {
  const rg = makeGenerator() as unknown as {
    mergeToolCallDeltas: (
      d: ToolCallDelta[],
      e: Record<number, ToolCallDelta>,
    ) => Record<number, ToolCallDelta>
  }
  return rg.mergeToolCallDeltas(deltas, existing)
}

describe('ResponseGenerator.mergeToolCallDeltas', () => {
  it('keeps distinct indices and concatenates streamed arguments (OpenAI style)', () => {
    let acc: Record<number, ToolCallDelta> = {}
    acc = merge([{ index: 0, id: 'a', function: { name: 'foo', arguments: '' } }], acc)
    acc = merge([{ index: 1, id: 'b', function: { name: 'bar', arguments: '' } }], acc)
    acc = merge([{ index: 0, function: { arguments: '{"x":1}' } }], acc)
    acc = merge([{ index: 1, function: { arguments: '{"y":2}' } }], acc)

    expect(Object.keys(acc)).toHaveLength(2)
    expect(acc[0].function?.name).toBe('foo')
    expect(acc[0].function?.arguments).toBe('{"x":1}')
    expect(acc[1].function?.name).toBe('bar')
    expect(acc[1].function?.arguments).toBe('{"y":2}')
  })

  it('splits complete parallel calls that reuse the same index (Ollama style)', () => {
    let acc: Record<number, ToolCallDelta> = {}
    acc = merge([{ index: 0, id: 'a', function: { name: 'foo', arguments: '{"x":1}' } }], acc)
    acc = merge([{ index: 0, id: 'b', function: { name: 'bar', arguments: '{"y":2}' } }], acc)
    acc = merge([{ index: 0, id: 'c', function: { name: 'baz', arguments: '{"z":3}' } }], acc)

    const names = Object.values(acc).map((tc) => tc.function?.name)
    expect(names).toEqual(['foo', 'bar', 'baz'])
  })

  it('still splits index-reused parallel calls when ids are absent', () => {
    let acc: Record<number, ToolCallDelta> = {}
    acc = merge([{ index: 0, function: { name: 'foo', arguments: '{"x":1}' } }], acc)
    acc = merge([{ index: 0, function: { name: 'bar', arguments: '{"y":2}' } }], acc)

    const names = Object.values(acc).map((tc) => tc.function?.name)
    expect(names).toEqual(['foo', 'bar'])
  })

  it('does not split when a continuation repeats the same id and name', () => {
    let acc: Record<number, ToolCallDelta> = {}
    acc = merge([{ index: 0, id: 'a', function: { name: 'foo', arguments: '{"x"' } }], acc)
    acc = merge([{ index: 0, id: 'a', function: { name: 'foo', arguments: ':1}' } }], acc)

    expect(Object.keys(acc)).toHaveLength(1)
    expect(acc[0].function?.name).toBe('foo')
    expect(acc[0].function?.arguments).toBe('{"x":1}')
  })
})
