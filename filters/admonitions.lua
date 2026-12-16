-- admonitions.lua — pandoc-forge filter library
-- Turns two common callout spellings into one structure every writer can render:
--
--   > [!NOTE]                       ::: warning
--   > Keep going.                   Mind the gap.
--                                   :::
--
-- Both become  Div .callout .callout-<kind> data-callout=<kind>
--                └ Div .callout-title [Para "Note"]  then the body blocks.
-- Kinds: note, tip, important, warning, caution, info, danger, example. A fenced div may set
-- a custom title with `title="..."`. Writers that have no divs (gfm, rst) fall back to a
-- paragraph with the title in bold, which pandoc does on its own.
-- Shape follows the pandoc/lua-filters tradition (MIT); independent implementation.
-- Copyright (c) 2026 Amr Abdel-Motaleb. MIT License. Part of https://github.com/bamr87/pandoc-forge

local TITLES = {
  note = 'Note', tip = 'Tip', important = 'Important', warning = 'Warning',
  caution = 'Caution', info = 'Info', danger = 'Danger', example = 'Example',
}

local function callout(kind, title, body)
  local title_div = pandoc.Div({ pandoc.Para({ pandoc.Str(title) }) }, pandoc.Attr('', { 'callout-title' }))
  local blocks = pandoc.List({ title_div })
  blocks:extend(body)
  return pandoc.Div(blocks, pandoc.Attr('', { 'callout', 'callout-' .. kind }, { ['data-callout'] = kind }))
end

local function strip_marker(inlines, marker_len)
  -- Drop inlines until their stringified length reaches the marker ("[!NOTE]"), then one separator.
  local rest = pandoc.Inlines({})
  local consumed = 0
  local done = false
  for _, il in ipairs(inlines) do
    if done then
      rest:insert(il)
    else
      consumed = consumed + #pandoc.utils.stringify(il)
      if consumed >= marker_len then done = true end
    end
  end
  while #rest > 0 and (rest[1].t == 'SoftBreak' or rest[1].t == 'Space' or rest[1].t == 'LineBreak') do
    rest:remove(1)
  end
  return rest
end

function BlockQuote(bq)
  local first = bq.content[1]
  if not first or (first.t ~= 'Para' and first.t ~= 'Plain') then return nil end
  local text = pandoc.utils.stringify(first)
  local kind = text:match('^%[!(%a+)%]')
  if not kind then return nil end
  kind = kind:lower()
  if not TITLES[kind] then return nil end
  local rest = strip_marker(first.content, #kind + 3)
  local body = pandoc.List()
  if #rest > 0 then
    body:insert(pandoc.Para(rest))
  end
  for i = 2, #bq.content do
    body:insert(bq.content[i])
  end
  return callout(kind, TITLES[kind], body)
end

function Div(div)
  local kind = div.classes[1]
  if not kind or not TITLES[kind] or div.classes:includes('callout') then return nil end
  local title = div.attributes['title'] or TITLES[kind]
  return callout(kind, title, div.content)
end
