-- include-files.lua — pandoc-forge filter library
-- Replaces a code block with class `include` by the parsed contents of the files it lists,
-- one path per line, relative to pandoc's working directory:
--
--     ```{.include shift-heading-level-by=1 format=markdown}
--     chapters/intro.md
--     chapters/usage.md
--     ```
--
-- Attributes: `shift-heading-level-by` (integer, default 0), `format` (pandoc reader, default
-- markdown). Lines starting with `#` are comments. A file that cannot be opened is reported as
-- a pandoc warning and skipped. The idea and attribute names follow include-files.lua from
-- pandoc/lua-filters (MIT, Albert Krewinkel); this is an independent, smaller implementation.
-- Copyright (c) 2026 Amr Abdel-Motaleb. MIT License. Part of https://github.com/bamr87/pandoc-forge

local function shift_headings(blocks, shift)
  if shift == 0 then return blocks end
  return blocks:walk({
    Header = function(h)
      h.level = math.max(1, math.min(6, h.level + shift))
      return h
    end,
  })
end

function CodeBlock(cb)
  if not cb.classes:includes('include') then return nil end
  local shift = tonumber(cb.attributes['shift-heading-level-by']) or 0
  local format = cb.attributes['format'] or 'markdown'
  local blocks = pandoc.List()
  for line in cb.text:gmatch('[^\r\n]+') do
    local file = line:match('^%s*(.-)%s*$')
    if file ~= '' and file:sub(1, 1) ~= '#' then
      local fh = io.open(file, 'r')
      if not fh then
        io.stderr:write('[WARNING] include-files: cannot open ' .. file .. '\n')
      else
        local contents = fh:read('a')
        fh:close()
        local doc = pandoc.read(contents, format)
        blocks:extend(shift_headings(doc.blocks, shift))
      end
    end
  end
  return blocks
end
