// Pošle kontakt z formuláře „kanalos“ (stránka /kanalos) do MailerLite.
// Spouští ho Netlify sám po každém ověřeném odeslání formuláře na webu.
// Ostatní formuláře webu (poptavka, ukazka) ignoruje.
//
// Proměnné v Netlify (Project configuration → Environment variables, scope Functions):
//   MAILERLITE_API_KEY    API token z MailerLite (Integrations → API). Tajný, nikam jinam nepatří.
//   ML_GROUP_MATERIALY    ID skupiny „KanálOS – materiály“ (dostane každý)
//   ML_GROUP_NEWSLETTER   ID skupiny „Newsletter Kanál s AI“ (jen se zaškrtnutým souhlasem)
// Dokud proměnné chybí, funkce nic nedělá a kontakty zůstávají jen v Netlify Forms.

const MAILERLITE_URL = "https://connect.mailerlite.com/api/subscribers"

export default async (req: Request) => {
  let payload: any
  try {
    payload = (await req.json())?.payload ?? {}
  } catch {
    return new Response("bad request", { status: 400 })
  }

  const data = payload.data ?? {}
  const formName = payload.form_name ?? data["form-name"]
  if (formName !== "kanalos" && data.zdroj !== "kanalos") {
    return new Response("ignored", { status: 200 })
  }

  const email = String(data.email ?? "").trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return new Response("missing email", { status: 200 })
  }
  const name = String(data.jmeno ?? "").trim().slice(0, 60)
  const newsletter = ["ano", "on", "true", "yes"].includes(String(data.newsletter ?? "").toLowerCase())

  const apiKey = Netlify.env.get("MAILERLITE_API_KEY")
  const groupMaterialy = Netlify.env.get("ML_GROUP_MATERIALY")
  const groupNewsletter = Netlify.env.get("ML_GROUP_NEWSLETTER")
  if (!apiKey || !groupMaterialy) {
    console.log("MailerLite není nastavený, kontakt zůstává jen v Netlify Forms.")
    return new Response("not configured", { status: 200 })
  }

  const groups = [groupMaterialy]
  if (newsletter && groupNewsletter) groups.push(groupNewsletter)

  const res = await fetch(MAILERLITE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      email,
      fields: name ? { name } : {},
      groups,
    }),
  })

  if (!res.ok) {
    console.error(`MailerLite odmítl kontakt: HTTP ${res.status}`)
    return new Response("mailerlite error", { status: 502 })
  }
  console.log(`Kontakt předán do MailerLite (newsletter: ${newsletter ? "ano" : "ne"}).`)
  return new Response("ok", { status: 200 })
}
