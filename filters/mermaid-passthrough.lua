-- mermaid-passthrough.lua — pandoc-forge filter library
-- A ```mermaid code block becomes <pre class="mermaid">…</pre> in HTML-family output so a page
-- that loads mermaid.js renders it; every other writer keeps the code block untouched (pass
-- through) so the diagram source is never lost. No rendering happens in pandoc: deterministic.
-- Copyright (c) 2026 Amr Abdel-Motaleb. MIT License. Part of https://github.com/bamr87/pandoc-forge

local function escape_html(s)
  return (s:gsub('&', '&amp;'):gsub('<', '&lt;'):gsub('>', '&gt;'))
end

local function is_html_family()
  return FORMAT:match('^html') or FORMAT == 'revealjs' or FORMAT == 'slidy' or FORMAT == 's5'
      or FORMAT == 'slideous' or FORMAT == 'dzslides' or FORMAT:match('^epub') or FORMAT == 'chunkedhtml'
end

function CodeBlock(cb)
  if not cb.classes:includes('mermaid') then return nil end
  if is_html_family() then
    return pandoc.RawBlock('html', '<pre class="mermaid">\n' .. escape_html(cb.text) .. '\n</pre>')
  end
  return nil
end
