import { useState } from "react";
import { Check, Palette, Search, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type ColourChoice = { name: string; hex: string };
const groups: Record<string, ColourChoice[]> = Object.fromEntries(Object.entries({
  Neutrals: [["Black","#171717"],["White","#ffffff"],["Ivory","#fffff0"],["Cream","#fff1d6"],["Beige","#d8c3a5"],["Taupe","#928477"],["Light Grey","#d1d5db"],["Charcoal","#44464a"]],
  Browns: [["Chocolate","#482b20"],["Dark Brown","#36251e"],["Chestnut","#954535"],["Caramel","#b77940"],["Tan","#c49a6c"],["Mocha","#886952"],["Honey Blonde","#d3a45b"],["Ash Blonde","#b7a28d"]],
  Reds: [["Red","#cf2027"],["Cherry","#a71930"],["Crimson","#b91438"],["Wine","#73243d"],["Burgundy","#641c34"],["Coral","#fa796b"],["Rust","#a94b2c"],["Terracotta","#bc654b"]],
  Pinks: [["Blush","#f0b8bf"],["Baby Pink","#f5c5dd"],["Rose","#d25e86"],["Hot Pink","#ec3989"],["Magenta","#bf1782"],["Dusty Pink","#c78f9b"]],
  Purples: [["Lavender","#c5b3e6"],["Lilac","#b998d5"],["Purple","#793bb7"],["Plum","#64345e"],["Violet","#6941c6"],["Aubergine","#39213e"]],
  Blues: [["Navy Blue","#14284a"],["Royal Blue","#2451c3"],["Sky Blue","#87c6eb"],["Baby Blue","#b5d8ed"],["Denim","#456b93"],["Turquoise","#20b7be"],["Teal","#167a7c"]],
  Greens: [["Olive","#777d39"],["Sage","#9eac89"],["Emerald","#087c54"],["Forest Green","#214b35"],["Mint","#aee3cf"],["Lime","#b4d840"],["Khaki","#8e9266"]],
  "Yellow & orange": [["Mustard","#d4a11f"],["Yellow","#f6d53f"],["Lemon","#f8ee83"],["Orange","#ec7b18"],["Peach","#f2b78b"],["Amber","#c87619"]],
  "Metallic & special": [["Gold","#b89948"],["Silver","#b9c0c9"],["Rose Gold","#c78b84"],["Bronze","#a76c40"],["Copper","#b66b48"],["Champagne","#e4cfad"],["Natural Black","#292522"]],
}).map(([group, values]) => [group, values.map(([name,hex]) => ({name,hex}))]));
const all = Object.values(groups).flat();
const norm = (value: string) => value.trim().toLowerCase();

export default function ProductColourPicker({ selected, onAdd, onRemove }: {
  selected: (ColourChoice & {id:string})[];
  onAdd: (colour: ColourChoice) => void;
  onRemove: (id:string) => void;
}) {
  const [search,setSearch] = useState("");
  const [group,setGroup] = useState("All");
  const [custom,setCustom] = useState(false);
  const [name,setName] = useState("");
  const [hex,setHex] = useState("#746a62");
  const [error,setError] = useState("");
  const displayed = (search.trim() || group==="All" ? all : groups[group] || all).filter(c=>norm(c.name).includes(norm(search)));
  const add = (choice:ColourChoice) => {
    if (!choice.name.trim()) {setError("Give your shade a name."); return;}
    if (selected.some(c=>norm(c.name)===norm(choice.name))) {setError("You've already added this colour."); return;}
    onAdd({name:choice.name.trim(),hex:choice.hex});setError("");
  };
  return <section className="space-y-3">
    <div className="flex items-center gap-2"><Palette className="h-4 w-4"/><span className="font-medium text-sm">Product colours</span></div>
    <p className="text-xs text-muted-foreground">Tap colours to add them. No colour codes needed.</p>
    {selected.length>0 && <div className="flex flex-wrap gap-2">{selected.map(c=><button type="button" key={c.id} aria-label={`Remove ${c.name}`} onClick={()=>onRemove(c.id)} className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs"><span className="h-4 w-4 rounded-full border" style={{backgroundColor:c.hex}}/>{c.name}<span aria-hidden>×</span></button>)}</div>}
    <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search colours, e.g. emerald" aria-label="Search colours" className="pl-9"/></div>
    <div className="flex gap-2 overflow-x-auto pb-1">{["All",...Object.keys(groups)].map(g=><button type="button" key={g} onClick={()=>{setGroup(g);setSearch("");}} aria-pressed={group===g} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${group===g?"bg-primary text-primary-foreground":"bg-card"}`}>{g}</button>)}</div>
    <div className="grid max-h-60 grid-cols-3 gap-2 overflow-y-auto rounded-lg border bg-card p-2 sm:grid-cols-4 lg:grid-cols-5">
      {displayed.map(c=>{const chosen=selected.find(s=>norm(s.name)===norm(c.name));return <button key={c.name} type="button" aria-pressed={!!chosen} onClick={()=>chosen?onRemove(chosen.id):add(c)} className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border p-1 text-center text-[11px] leading-tight ${chosen?"border-primary bg-primary/5":"border-transparent hover:border-border"}`}><span className="relative h-8 w-8 rounded-full border shadow-sm" style={{backgroundColor:c.hex}}>{chosen&&<span className="absolute -right-1 -top-1 rounded-full bg-primary p-0.5 text-white"><Check className="h-3 w-3"/></span>}</span>{c.name}</button>})}
      {!displayed.length && <p className="col-span-full p-3 text-center text-sm text-muted-foreground">No matching named colours. Add your own shade below.</p>}
    </div>
    <Button type="button" variant="outline" size="sm" onClick={()=>setCustom(v=>!v)} aria-expanded={custom}><Plus className="mr-1 h-4 w-4"/>Custom shade</Button>
    {custom && <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3">
      <label className="flex flex-col gap-1 text-xs font-medium">Pick a shade<input type="color" value={hex} onChange={e=>setHex(e.target.value)} className="h-10 w-14 cursor-pointer" /></label>
      <label className="min-w-32 flex-1 text-xs font-medium">Shade name<Input className="mt-1" value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Honey Blonde" maxLength={60}/></label>
      <Button type="button" onClick={()=>{if(name.trim()&&!selected.some(c=>norm(c.name)===norm(name))){add({name,hex});setName("");}else add({name,hex});}}>Add shade</Button>
    </div>}
    {error && <p role="status" className="text-xs text-destructive">{error}</p>}
  </section>;
}
