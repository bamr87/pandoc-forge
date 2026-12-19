-- strip-jekyll-liquid.lua — pandoc-forge filter library
-- Removes Jekyll/Liquid tags ({% ... %}) and output markup ({{ ... }}) so a Jekyll post or
-- page exports cleanly to formats that do not run Liquid. A paragraph that was only a tag
-- (for example `{% include note.html %}`) disappears; inline output such as
-- `Hello {{ site.title }} world.` becomes `Hello world.`
--
-- Mode: metadata `liquid: strip` (default) or `liquid: keep` (no-op, for jekyll→jekyll runs).
-- Copyright (c) 2026 Amr Abdel-Motaleb. MIT License. Part of https://github.com/bamr87/pandoc-forge

local mode = 'strip'

local function opens_liquid(s)
  return s:sub(1, 2) == '{%' or s:sub(1, 2) == '{{'
end

local function closes_liquid(s)
  return s:sub(-2) == '%}' or s:sub(-2) == '}}'
end

local function is_space(el)
  return el.t == 'Space' or el.t == 'SoftBreak'
end

local function strip_inlines(inlines)
  local out = pandoc.Inlines({})
  local inside = false
  for _, el in ipairs(inlines) do
    if inside then
      if el.t == 'Str' and closes_liquid(el.text) then
        inside = false
      end
    elseif el.t == 'Str' and opens_liquid(el.text) then
      -- drop one separator before the tag so "a {{ x }} b" becomes "a b"
      if #out > 0 and is_space(out[#out]) then
        out:remove(#out)
      end
      if not (closes_liquid(el.text) and #el.text >= 4) then
        inside = true
      end
    else
      out:insert(el)
    end
  end
  -- trim separators left at the edges
  while #out > 0 and is_space(out[1]) do out:remove(1) end
  while #out > 0 and is_space(out[#out]) do out:remove(#out) end
  return out
end

local function drop_if_empty(block)
  if #block.content == 0 then
    return {}
  end
  return block
end

return {
  {
    Meta = function(meta)
      if meta.liquid then
        mode = pandoc.utils.stringify(meta.liquid)
      end
    end,
  },
  {
    Inlines = function(inlines)
      if mode == 'keep' then return nil end
      return strip_inlines(inlines)
    end,
    Para = function(p)
      if mode == 'keep' then return nil end
      return drop_if_empty(p)
    end,
    Plain = function(p)
      if mode == 'keep' then return nil end
      return drop_if_empty(p)
    end,
  },
}
