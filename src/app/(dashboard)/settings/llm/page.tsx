"use client"

import { T, useT } from "@/components/ui/t"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Save, Plus, Trash2, Cpu, RefreshCw, Loader2, Star, ArrowDown } from "lucide-react"
import { toast } from "sonner"
import { api, apiJson } from "@/lib/api"

interface LLMProvider {
  id: string; name: string; apiKey: string; baseUrl: string
  models: string[]; availableModels: string[]; fetching: boolean
}

let llmIdCounter = 1
function newProvider(name = ""): LLMProvider {
  return { id: `p_${llmIdCounter++}`, name, apiKey: "", baseUrl: "", models: [], availableModels: [], fetching: false }
}

export default function LLMSettingsPage() {
  const t = useT()
  const [providers, setProviders] = useState<LLMProvider[]>([])
  const [systemPrompt, setSystemPrompt] = useState("Você é um copywriter especializado em marketing de afiliados da Shopee no Brasil. Crie copys criativas e envolventes, MUITOS emojis, linguagem informal e próxima do leitor. Sempre use 'Clique' nunca 'Clica'. Responda apenas com JSON válido.")
  const [userTemplate, setUserTemplate] = useState("Crie uma copy de divulgação para o produto: {titulo} - Preço: R$ {preco} - Link: {link_afiliado}")
  const [addOpen, setAddOpen] = useState(false); const [newName, setNewName] = useState(""); const [newKey, setNewKey] = useState(""); const [newUrl, setNewUrl] = useState("")
  const [primaryModel, setPrimaryModel] = useState(""); const [fallbackModel, setFallbackModel] = useState("")
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    api("/api/config/llm").then(r => r.json()).then((data: any) => {
      if (data.systemPrompt) setSystemPrompt(data.systemPrompt)
      if (data.userTemplate) setUserTemplate(data.userTemplate)
      if (data.providers?.length) {
        const normalized: LLMProvider[] = data.providers.map((p: any, i: number) => ({
          id: p.id || `p_db_${i}`,
          name: p.name || "",
          apiKey: p.apiKey ?? p.api_key ?? "",
          baseUrl: p.baseUrl ?? p.base_url ?? "",
          models: Array.isArray(p.models) ? p.models : (p.primary_model ? [p.primary_model] : []),
          availableModels: Array.isArray(p.availableModels) ? p.availableModels : [],
          fetching: false,
        }))
        setProviders(normalized)
        const primaryRow = data.providers.find((p: any) => p.is_primary)
        const fallbackRow = data.providers.find((p: any) => !p.is_primary && p.enabled)
        if (primaryRow?.primary_model) setPrimaryModel(primaryRow.primary_model)
        if (primaryRow?.fallback_model) setFallbackModel(primaryRow.fallback_model)
        else if (fallbackRow?.primary_model) setFallbackModel(fallbackRow.primary_model)
      }
    }).catch(() => {}).finally(() => setLoaded(true))
  }, [])

  const allModels = providers.flatMap(p => (p.models || []).map(m => ({ providerId: p.id, providerName: p.name, model: m, label: `${p.name || "Provedor"} — ${m}` })))

  const addProvider = () => {
    if (!newName.trim()) { toast.error("Informe o nome"); return }
    setProviders(prev => [...prev, { ...newProvider(newName), apiKey: newKey, baseUrl: newUrl || "https://api.openai.com/v1" }])
    setNewName(""); setNewKey(""); setNewUrl(""); setAddOpen(false)
  }
  const removeProvider = (id: string) => {
    setProviders(prev => prev.filter(p => p.id !== id))
    const currentAllModels = (p_list => p_list.flatMap(p => (p.models || []).map(m => ({ providerId: p.id, model: m }))))(providers.filter(p => p.id !== id))
    if (!currentAllModels.find(m => m.model === primaryModel)) setPrimaryModel("")
    if (!currentAllModels.find(m => m.model === fallbackModel)) setFallbackModel("")
  }
  const updateProvider = (id: string, update: Partial<LLMProvider>) => setProviders(prev => prev.map(p => p.id === id ? { ...p, ...update } : p))
  const addModel = (pid: string, m: string) => setProviders(prev => prev.map(p => p.id === pid && !p.models.includes(m) ? { ...p, models: [...p.models, m] } : p))
  const removeModel = (pid: string, m: string) => { setProviders(prev => prev.map(p => p.id === pid ? { ...p, models: p.models.filter(x => x !== m) } : p)); if (primaryModel === m) setPrimaryModel(""); if (fallbackModel === m) setFallbackModel("") }

  const fetchModels = async (provider: LLMProvider) => {
    if (!provider.apiKey) { toast.error("Informe a API Key primeiro"); return }
    updateProvider(provider.id, { fetching: true })
    try {
      const res = await api("/api/llm/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: provider.apiKey, baseUrl: provider.baseUrl }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
      updateProvider(provider.id, { availableModels: data.models, fetching: false })
      toast.success(`${data.models.length} ${t("models available")}`)
    } catch (e: unknown) {
      updateProvider(provider.id, { fetching: false })
      toast.error(`Erro: ${e instanceof Error ? e.message : "Desconhecido"}`)
    }
  }

  const handleSave = async () => {
    const primaryEntry = allModels.find(m => m.model === primaryModel)
    const fallbackEntry = fallbackModel && fallbackModel !== primaryModel
      ? allModels.find(m => m.model === fallbackModel)
      : undefined
    const primaryProviderId = primaryEntry?.providerId
    const fallbackProviderId = fallbackEntry?.providerId
    const sameProviderFallback = !!primaryProviderId && primaryProviderId === fallbackProviderId
    const serialized = providers.map(p => {
      const isPrimaryProvider = p.id === primaryProviderId
      const isFallbackProvider = p.id === fallbackProviderId && !sameProviderFallback
      return {
        name: p.name,
        api_key: p.apiKey,
        base_url: p.baseUrl,
        models: p.models,
        primary_model: isPrimaryProvider
          ? primaryModel
          : isFallbackProvider
            ? fallbackModel
            : (p.models[0] || ""),
        fallback_model: sameProviderFallback && isPrimaryProvider ? fallbackModel : "",
        enabled: !!(p.apiKey && p.baseUrl),
        is_primary: isPrimaryProvider,
      }
    })
    try {
      await apiJson("/api/config/llm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ systemPrompt, userTemplate, providers: serialized }) })
      toast.success("Salvo")
    } catch (e) {
      toast.error(`Erro ao salvar: ${e instanceof Error ? e.message : "desconhecido"}`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Cpu className="w-6 h-6 text-primary shrink-0" />
            <T>LLM settings</T>
          </h1>
        </div>
      </div>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-bold"><T>System instructions & prompts</T></CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Define the tone of voice and the product template sent to the AI</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">System Prompt (Personalidade da IA)</Label>
            <Textarea value={systemPrompt} onChange={e => setSystemPrompt(e.target.value)} className="min-h-[100px] text-sm bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold"><T>User template (product structuring)</T></Label>
            <Textarea value={userTemplate} onChange={e => setUserTemplate(e.target.value)} className="min-h-[80px] text-sm bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl" />
          </div>
          <div className="bg-primary/5 dark:bg-primary/10 border border-primary/10 rounded-2xl p-4 text-xs font-semibold space-y-1.5 leading-relaxed">
            <p className="font-bold text-xs text-foreground">Retorno JSON Esperado:</p>
            <p className="text-muted-foreground">
              A resposta da IA precisa obrigatoriamente retornar as propriedades:
              <br />
              <code className="text-primary font-bold">"intro"</code>: 1 frase chamativa com emojis.
              <br />
              <code className="text-primary font-bold">"beneficios"</code>: Array com 5 tópicos contendo vantagens.
              <br />
              <code className="text-primary font-bold">"cta"</code>: Call to action indicando o link.
              <br />
              <code className="text-primary font-bold">"hashtags"</code>: 5 hashtags populares.
            </p>
          </div>
        </CardContent>
      </Card>

      {allModels.length > 0 && (
        <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-bold">Modelos Globais</CardTitle>
            <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Choose the main production model and the safety fallback</T></CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                Modelo Principal
              </Label>
              <Select value={primaryModel} onValueChange={v => { setPrimaryModel(v || ""); if (v === fallbackModel) setFallbackModel("") }}>
                <SelectTrigger className="bg-white/50 dark:bg-zinc-950/50 shadow-xs text-sm rounded-xl h-10 font-semibold">
                  <SelectValue placeholder="Selecionar modelo...">
                    {allModels.find(m => m.model === primaryModel)?.label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-[300px] rounded-xl border-border/40">
                  {allModels.filter(m => !fallbackModel || m.model !== fallbackModel).map(m => (
                    <SelectItem key={m.model} value={m.model} className="text-sm py-1.5 font-medium">{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-1">
                <ArrowDown className="w-3.5 h-3.5 text-zinc-500" />
                Modelo de Fallback
              </Label>
              <Select value={fallbackModel} onValueChange={v => { setFallbackModel(v || ""); if (v === primaryModel) setPrimaryModel("") }}>
                <SelectTrigger className="bg-white/50 dark:bg-zinc-950/50 shadow-xs text-sm rounded-xl h-10 font-semibold">
                  <SelectValue placeholder="<T>No fallback (optional)</T>">
                    {allModels.find(m => m.model === fallbackModel)?.label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-[300px] rounded-xl border-border/40">
                  {allModels.filter(m => !primaryModel || m.model !== primaryModel).map(m => (
                    <SelectItem key={m.model} value={m.model} className="text-sm py-1.5 font-medium">{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {providers.map((provider, i) => (
        <Card key={provider.id} className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
          <CardHeader className="pb-3 border-b border-border/40 bg-muted/10">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Cpu className="w-4.5 h-4.5 text-primary" />
                {provider.name || `Provedor ${i + 1}`}
              </CardTitle>
              <Button variant="ghost" size="icon" className="w-8 h-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => removeProvider(provider.id)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold"><T>Provider name</T></Label>
                <Input value={provider.name} onChange={e => updateProvider(provider.id, { name: e.target.value })} className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">API Key</Label>
                <Input type="password" value={provider.apiKey} onChange={e => updateProvider(provider.id, { apiKey: e.target.value })} className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium" />
              </div>
            </div>
            
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Endpoint / URL Base</Label>
              <Input value={provider.baseUrl} onChange={e => updateProvider(provider.id, { baseUrl: e.target.value })} className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-mono text-xs font-semibold" />
            </div>

            <div className="border border-border/40 rounded-2xl p-4 space-y-3 bg-muted/20">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Modelos Ativos{provider.models.length > 0 ? ` (${provider.models.length})` : ""}</span>
                <Button variant="outline" size="sm" onClick={() => fetchModels(provider)} disabled={provider.fetching} className="rounded-lg h-8 px-3 text-xs font-bold shadow-xs">
                  {provider.fetching ? (
                    <Loader2 className="w-3 h-3 animate-spin mr-1.5" />
                  ) : (
                    <RefreshCw className="w-3 h-3 mr-1.5" />
                  )}
                  <T>Fetch models</T>
                </Button>
              </div>
              
              {provider.models.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {provider.models.map(m => (
                    <Badge key={m} variant="secondary" className="gap-1.5 text-xs font-semibold py-0.5 pl-2 pr-1 rounded-md bg-muted/50 border border-border/30">
                      {m}
                      <button onClick={() => removeModel(provider.id, m)} className="hover:text-destructive font-black text-xs">&times;</button>
                    </Badge>
                  ))}
                </div>
              )}
              
              {provider.availableModels && provider.availableModels.length > 0 && (
                <div className="space-y-2 pt-2.5 border-t border-border/30">
                  <div className="flex gap-2">
                    <Select value="" onValueChange={v => { if (v) addModel(provider.id, v) }}>
                      <SelectTrigger className="flex-1 bg-white/50 dark:bg-zinc-950/50 shadow-xs text-xs rounded-xl h-9 font-semibold">
                        <SelectValue placeholder={t("Add model from the list...")} />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] rounded-xl border-border/40">
                        {provider.availableModels.filter(m => !provider.models.includes(m)).slice(0, 200).map(m => (
                          <SelectItem key={m} value={m} className="text-xs py-1.5 font-medium">{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogTrigger render={
          <Button className="w-full rounded-2xl h-11 font-bold border border-dashed border-primary/20 bg-primary/5 text-primary hover:bg-primary/10 shadow-xs">
            <Plus className="w-4 h-4 mr-2" />
            <T>Add AI provider</T>
          </Button>
        } />
        <DialogContent className="sm:max-w-lg rounded-2xl border-border/40">
          <DialogHeader>
            <DialogTitle className="font-bold"><T>Add provider</T></DialogTitle>
            <DialogDescription className="text-xs font-semibold text-muted-foreground"><T>Configure the credentials and endpoint of the OpenAI-compatible AI provider</T></DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Nome do Provedor</Label>
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="OpenAI, Anthropic, DeepSeek, etc." className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">API Key</Label>
              <Input type="password" value={newKey} onChange={e => setNewKey(e.target.value)} placeholder="sk-..." className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">URL Base (Endpoint)</Label>
              <Input value={newUrl} onChange={e => setNewUrl(e.target.value)} placeholder="https://api.openai.com/v1" className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-mono text-xs font-medium" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)} className="rounded-xl">Cancelar</Button>
            <Button onClick={addProvider} className="rounded-xl">
              <Plus className="w-4 h-4 mr-2" />
              <T>Add</T>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {providers.length > 0 && (
        <div className="flex justify-end pt-2">
          <Button onClick={handleSave} size="lg" className="rounded-xl font-bold min-w-[140px] shadow-sm">
            <Save className="w-4 h-4 mr-2" />
            <T>Save all</T>
          </Button>
        </div>
      )}
    </div>
  )
}
