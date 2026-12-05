/**
 * Minimal `react/jsx-runtime` for the bundled markdown pipeline.
 *
 * The DSH module table exposes `react` but not its jsx subpath, so the bundle
 * must not emit `require('react/jsx-runtime')`. This shim keeps the automatic
 * runtime working through the same React instance the loader provides.
 */
import React from 'react'

export const Fragment = React.Fragment

export function jsx(type, props, key) {
  const config = props || {}
  const rest = {}
  let children
  for (const name of Object.keys(config)) {
    if (name === 'children') children = config[name]
    else rest[name] = config[name]
  }
  if (key !== undefined) rest.key = key
  if (children === undefined) return React.createElement(type, rest)
  return Array.isArray(children)
    ? React.createElement(type, rest, ...children)
    : React.createElement(type, rest, children)
}

export const jsxs = jsx
export const jsxDEV = jsx
