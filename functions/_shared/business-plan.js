const BUSINESS_PLAN_RE = /\\b(business\\s+plan|30\\s*[- ]?day|30\\s*din|marketing\\s+plan|karobari\\s+plan)\\b/i;

export function extractBudgetCap(prompt) {
  const patterns = [
    /(?:maximum|max(?:imum)?(?:\\s+total)?\\s+budget|budget(?:\\s+limit)?|spending\\s+limit)[^\\d]{0,40}(?:PKR|Rs\\.?|₨)?\\s*([\\d][\\d,]*)/i,
    /(?:PKR|Rs\\.?|₨)\\s*([\\d][\\d,]*)/i
  ];
  for (const pattern of patterns) {
    const match = String(prompt).match(pattern);
    if (match) {
      const value = Number(match[1].replace(/,/g, ""));
      if (Number.isSafeInteger(value) && value >= 0) return value;
    }
  }
  return null;
}

export function isBudgetedBusinessPlan(prompt) {
  return BUSINESS_PLAN_RE.test(String(prompt)) && extractBudgetCap(prompt) !== null;
}

export function buildDeterministicBusinessPlan(prompt) {
  const cap = extractBudgetCap(prompt);
  if (cap === null) return null;
  const english = /\\b(english only|in english|respond in english)\\b/i.test(prompt);
  const days = english
    ? [
        ["Days 1–3: Verify the facts", "Physically count current stock; record only quantities actually checked. Review available sales and expense records. Mark missing records as unavailable."],
        ["Days 4–7: Prepare accurate listings", "Photograph products already in stock. Publish only verified names, prices and availability. Correct shop contact and location details on profiles you already control."],
        ["Days 8–14: Customer follow-up", "Ask recent customers for honest feedback. Reply to messages and reviews. Do not offer giveaways, discounts or referral rewards unless their full cost is approved."],
        ["Days 15–21: Show real work", "Share genuine completed printing samples and available mobile accessories. State delivery, warranty and turnaround terms only when confirmed."],
        ["Days 22–26: Improve operations", "Record each order, purchase, expense and payment using existing tools. Compare actual results with source records; do not estimate missing figures as facts."],
        ["Days 27–30: Review and decide", "Summarize verified enquiries, orders, sales and expenses. Choose next month's actions only after reviewing actual results and supplier quotations."]
      ]
    : [
        ["Din 1–3: Asal data check karein", "Dukaan ka stock khud gin kar sirf verified quantity likhein. Jo sales aur kharchay ka record mojood hai usay check karein. Missing data ko unavailable likhein."],
        ["Din 4–7: Durust product details", "Mojood products ki apne phone se asli photos lein. Sirf verified naam, qeemat aur availability share karein. Apne mojooda online profiles par contact aur location details check karein."],
        ["Din 8–14: Customers se rabta", "Recent customers se sachcha feedback maangein. Messages aur reviews ka jawab dein. Giveaway, discount ya referral reward tab tak na dein jab tak uska poora kharcha approve na ho."],
        ["Din 15–21: Asli kaam dikhayein", "Apne completed printing orders aur mojood mobile accessories ki asli photos share karein. Delivery, warranty aur tayyari ka waqt sirf tab batayein jab confirm ho."],
        ["Din 22–26: Rozmarrah record behtar karein", "Har order, purchase, expense aur payment ko mojooda tools mein record karein. Missing figures ko haqeeqat bana kar na likhein."],
        ["Din 27–30: Mahana jaiza", "Sirf verified enquiries, orders, sales aur expenses ka summary banayein. Agle mahine ke paid steps ka faisla actual results aur supplier quotations dekh kar karein."]
      ];
  const title = english ? "30-day business plan" : "30 din ka business plan";
  const capLine = english
    ? `Your maximum budget is PKR ${cap.toLocaleString("en-PK")}. This plan commits PKR 0 in new cash spending; it does not assume sales, profit, stock or customer counts.`
    : `Aapki maximum budget limit PKR ${cap.toLocaleString("en-PK")} hai. Is plan mein naya cash kharcha PKR 0 rakha gaya hai. Sales, profit, stock ya customers ki koi tadaad assume nahi ki gayi.`;
  const schedule = days.map(([heading, detail]) => `\\n\\n**${heading}**\\n${detail}`).join("");
  const notes = english
    ? "\\n\\n**Budget control**\\n- Planned new cash spend: PKR 0.\\n- Remaining from the stated cap: PKR " + cap.toLocaleString("en-PK") + ".\\n- Printing, ads, website work, giveaways, subscriptions, transport or hired help are NOT included as free. Get a current quote and your approval before adding any such cost.\\n- PKR 0 means no new cash purchase is proposed; your time, existing internet/device costs and existing overheads are not valued here.\\n- No sales, income or profit forecast is made because verified records were not provided."
    : "\\n\\n**Budget ka hisaab**\\n- Is plan ka naya cash kharcha: PKR 0.\\n- Aapki limit mein baqi raqam: PKR " + cap.toLocaleString("en-PK") + ".\\n- Printing, ads, website, giveaways, subscriptions, delivery/transport ya hired staff ko free nahi maana gaya. In mein se koi paid kaam shuru karne se pehle current quotation aur aapki approval lazmi hai.\\n- PKR 0 ka matlab hai koi nayi cash purchase propose nahi ki. Aapka waqt, pehle se mojood internet/device aur dukaan ke fixed kharchay is hisaab mein shamil nahi.\\n- Verified records na hone ki wajah se sales, income ya profit ka forecast nahi diya gaya.";
  const closing = english
    ? "\\n\\n**Important:** This is an action schedule, not a promise of ranking, sales or profit. Add actual figures only after checking source records."
    : "\\n\\n**Zaroori baat:** Yeh kaam ka schedule hai, Google ranking, sales ya profit ki guarantee nahi. Asal figures sirf records check karne ke baad add karein.";
  return { answer: `**${title}**\\n\\n${capLine}${schedule}${notes}${closing}`, budgetCap: cap, plannedSpend: 0 };
}
