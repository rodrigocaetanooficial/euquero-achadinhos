async function main() {
  const url = "https://example.com/login-euquero/api/execute"
  const body = {
    url: "https://shopee.com.br/Console-Port%C3%A1til-R36S-de-15.000-Jogos-V%C3%ADdeo-Game-64g-Linux-Tela-IPS-3.5-Polegadas-i.1604972581.51156297650?extraParams=%7B%22display_model_id%22%3A297413330609%2C%22model_selection_logic%22%3A3%7D&sp_atk=90d2f4a1-4763-4781-97af-3ab9c71a9b75&xptdk=90d2f4a1-4763-4781-97af-3ab9c71a9b75",
    platforms: ["youtube-shorts"],
    source: "manual"
  }
  
  console.log("Triggering test post on example.com...")
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.SHOPEE_PUBLISHER_API_KEY ?? ""}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  })
  
  console.log("Status:", res.status)
  try {
    console.log("Response:", await res.json())
  } catch (e) {
    console.log("Response Text:", await res.text())
  }
}

main().catch(console.error)
