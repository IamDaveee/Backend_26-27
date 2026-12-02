const form=document.getElementById("hirForm").addEventListener("submit", async (e)=>{
    e.preventDefault()
    const adatok = new FormData(e.target)
    console.log(Object.fromEntries(adatok));

    const response = await fetch("/api/hirfolyam", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(adatok)),
        headers: {"Content-Type":"application/json"}
    })

    const res = await response.json()
    //van-e hiba
    if (!response.ok) {
        alert(res.error)
        return
    }

    alert(`A ${res.megnevezes} megnevezésű hírfolyam ${res.id} azonosítóval bekerült az adatbázisba!`)
})