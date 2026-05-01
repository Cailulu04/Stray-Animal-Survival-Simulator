const INITIAL_STATS = { health: 50, hunger: 50, safety: 50 };
const WEATHER_POOL = ["暴雨🌧", "高温☀️", "寒冷❄️"];
const BI = (zh, en) => `${zh} / ${en}`;

const state = {
  animal: null,
  stepIndex: 0,
  currentFlow: [],
  stats: { ...INITIAL_STATS },
  choices: [],
  apiStatus: "",
  flags: {
    weatherTriggered: false,
    weatherType: null,
    weatherPenalty: 0,
    competitionTriggered: false,
    competitionRisk: 0
  }
};

const FLOWS = {
  cat: [
    {
      key: "cat_food_search",
      title: BI("第1轮：找食物 🐱", "Round 1: Find Food 🐱"),
      text: BI("夜色中，你是一只流浪猫，肚子咕咕叫。你会怎么找食物？", "At night, you are a stray cat and very hungry. How will you find food?"),
      options: [
        { label: BI("去翻垃圾桶", "Search trash bins"), effect: { hunger: -10, safety: -10 }, note: BI("找到残食但有碎片风险。", "You may find leftovers but face injury risks.") },
        { label: BI("跟着人类", "Follow humans"), effect: { hunger: -10, safety: -15 }, note: BI("可能被喂，也可能被驱赶。", "You may be fed or chased away.") },
        { label: BI("躲起来观察", "Hide and observe"), effect: { hunger: +10, safety: +10 }, note: BI("更安全，但更饿。", "Safer, but hunger gets worse.") }
      ]
    },
    {
      key: "cat_food_competition",
      title: BI("食物竞争事件 ⚠️", "Food Competition Event ⚠️"),
      text: BI("你发现食物，但周围还有其他流浪动物。", "You found food, but other strays are nearby."),
      options: [
        { label: BI("抢夺（猫冲突收益低）", "Fight for food (cats gain less)"), effect: { hunger: -10, safety: -15 }, note: BI("吃到一些，但受伤风险更高。", "You may eat some food, but injury risk rises.") },
        { label: BI("等待机会", "Wait for a chance"), effect: { hunger: +10, safety: -10 }, note: BI("冲突小，但可能吃不到。", "Lower conflict, but you may get nothing.") },
        { label: BI("离开", "Leave"), effect: { hunger: +15, safety: +10 }, note: BI("更安全，但更饿。", "Safer, but hunger keeps rising.") }
      ]
    },
    {
      key: "cat_env_risk",
      title: BI("第2轮：环境风险 🌙", "Round 2: Environmental Risks 🌙"),
      text: BI("你穿过车流与人群边缘区域，怎么行动？", "You move through traffic and crowds. What will you do?"),
      options: [
        { label: BI("躲车底", "Hide under a car"), effect: { safety: +10, health: -10 }, note: BI("能躲一时，但空气差。", "You avoid danger briefly, but health suffers.") },
        { label: BI("跑向人群", "Run toward crowds"), effect: { hunger: -10, safety: -15 }, note: BI("有食物机会但更危险。", "Food chance improves, but danger rises.") },
        { label: BI("找建筑角落", "Find a building corner"), effect: { safety: +10, health: +10 }, note: BI("相对稳定。", "A relatively stable option.") }
      ]
    },
    {
      key: "cat_weather_event",
      title: BI("极端天气突发 🌧☀️❄️", "Extreme Weather Event 🌧☀️❄️"),
      dynamicText() {
        const weather = randomWeather();
        state.flags.weatherTriggered = true;
        state.flags.weatherType = weather;
        return BI(`天气骤变：${getWeatherBi(weather)}。你必须立刻应对。`, `Weather suddenly changes: ${getWeatherBi(weather)}. You must respond now.`);
      },
      options: [
        { label: BI("躲进车底", "Hide under a car"), effect: { safety: +10, health: -10 }, note: BI("能挡风雨，但有健康风险。", "Shelters you, but increases health risk.") },
        { label: BI("进入建筑角落", "Move into a building corner"), effect: { safety: +10, health: +10 }, note: BI("相对最稳妥。", "The safest option overall.") },
        { label: BI("原地硬撑", "Stay outside"), effect: { health: -15, safety: -10 }, note: BI("伤害最大。", "This causes the most harm.") }
      ]
    },
    {
      key: "cat_danger",
      title: BI("第3轮：危险事件 🚗🐕", "Round 3: Danger Event 🚗🐕"),
      text: BI("你遇到车辆与追逐风险，必须快速选择：", "You face traffic and chase risks. Choose quickly:"),
      options: [
        { label: BI("逃跑", "Run away"), effect: { safety: +10, health: -10 }, note: BI("脱险概率提升，消耗体力。", "Escape chance rises, but you lose energy.") },
        { label: BI("对抗", "Fight back"), effect: { safety: -15, health: -10 }, note: BI("受伤风险高。", "High chance of injury.") },
        { label: BI("躲避掩体", "Hide behind cover"), effect: { safety: +10, health: +10 }, note: BI("谨慎规避，成功率较高。", "Careful avoidance gives better outcomes.") }
      ]
    }
  ],
  dog: [
    {
      key: "dog_food_search",
      title: BI("第1轮：找食物 🐶", "Round 1: Find Food 🐶"),
      text: BI("你是一只流浪狗，今天几乎没吃东西。你会：", "You are a stray dog and barely ate today. You will:"),
      options: [
        { label: BI("翻垃圾", "Search trash"), effect: { hunger: -10, safety: -10 }, note: BI("吃到概率高但有受伤风险。", "Likely to find food but injury risk exists.") },
        { label: BI("跟着人类", "Follow humans"), effect: { hunger: -10, safety: -10 }, note: BI("有投喂机会。", "There is a chance to be fed.") },
        { label: BI("找其他狗", "Find other dogs"), effect: { hunger: -10, safety: -15 }, note: BI("可能共享资源也可能冲突。", "Could share resources or trigger conflict.") }
      ]
    },
    {
      key: "dog_food_competition",
      title: BI("食物竞争事件 ⚠️", "Food Competition Event ⚠️"),
      text: BI("发现食物，几只流浪动物同时冲来。", "Food appears, and several strays rush in."),
      options: [
        { label: BI("抢夺（狗冲突收益高）", "Fight for food (dogs gain more)"), effect: { hunger: -15, safety: -10 }, note: BI("收益高，但仍有风险。", "Higher reward, but still risky.") },
        { label: BI("等待时机", "Wait for timing"), effect: { hunger: +10, safety: -10 }, note: BI("冲突降低但可能空手。", "Lower conflict, but may leave hungry.") },
        { label: BI("离开", "Leave"), effect: { hunger: +15, safety: +10 }, note: BI("更安全但更饿。", "Safer, but hunger rises.") }
      ]
    },
    {
      key: "dog_human_interaction",
      title: BI("第2轮：人类互动 👥", "Round 2: Human Interaction 👥"),
      text: BI("你进入街区，面对人类你会：", "You enter a neighborhood. Facing humans, you will:"),
      options: [
        { label: BI("靠近人类", "Approach humans"), effect: { hunger: -10, safety: -10 }, note: BI("可能得到食物也可能被驱赶。", "You may receive food or be chased.") },
        { label: BI("远离人类", "Stay away from humans"), effect: { safety: +10, hunger: +10 }, note: BI("安全些但更难觅食。", "Safer but harder to find food.") },
        { label: BI("吠叫", "Bark"), effect: { safety: -10, health: -10 }, note: BI("可能激化冲突。", "May escalate conflict.") }
      ]
    },
    {
      key: "dog_weather_event",
      title: BI("极端天气突发 🌧☀️❄️", "Extreme Weather Event 🌧☀️❄️"),
      dynamicText() {
        const weather = randomWeather();
        state.flags.weatherTriggered = true;
        state.flags.weatherType = weather;
        return BI(`天空突变：${getWeatherBi(weather)}。你必须立刻找对策。`, `Sudden weather shift: ${getWeatherBi(weather)}. Choose quickly.`);
      },
      options: [
        { label: BI("找阴凉/挡雨处", "Find shade/shelter"), effect: { safety: +10, health: +10 }, note: BI("最稳妥。", "Most stable option.") },
        { label: BI("进废弃建筑", "Enter abandoned building"), effect: { safety: +10, health: -10 }, note: BI("可避天气但环境脏乱。", "Shelter helps, but sanitation is poor.") },
        { label: BI("继续在外活动", "Stay outside"), effect: { health: -15, safety: -10 }, note: BI("伤害较大。", "Likely to cause major harm.") }
      ]
    },
    {
      key: "dog_survival_risk",
      title: BI("第3轮：生存风险 ⚠️", "Round 3: Survival Risks ⚠️"),
      text: BI("深夜风险叠加，你选择：", "Risks stack up at night. You choose:"),
      options: [
        { label: BI("过马路", "Cross the road"), effect: { safety: -15, hunger: -10 }, note: BI("有觅食机会，交通风险高。", "May reach food, but traffic is dangerous.") },
        { label: BI("与其他狗冲突", "Fight other dogs"), effect: { safety: -15, hunger: -10, health: -10 }, note: BI("收益和代价都高。", "High reward and high cost.") },
        { label: BI("找避难所", "Find shelter"), effect: { safety: +10, health: +10, hunger: +10 }, note: BI("更安全，但一时吃不到。", "Safer, but hunger stays for now.") }
      ]
    }
  ]
};

function randomWeather() {
  return WEATHER_POOL[Math.floor(Math.random() * WEATHER_POOL.length)];
}

function startGame(animal) {
  setTheme(animal);
  state.animal = animal;
  state.stepIndex = 0;
  state.currentFlow = FLOWS[animal];
  state.stats = { ...INITIAL_STATS };
  state.choices = [];
  state.flags = { weatherTriggered: false, weatherType: null, weatherPenalty: 0, competitionTriggered: false, competitionRisk: 0 };
  renderStep();
}

function updateStats(effect) {
  ["health", "hunger", "safety"].forEach((k) => {
    if (typeof effect[k] !== "number") return;
    const d = effect[k];
    if (Math.abs(d) !== 10 && Math.abs(d) !== 15) return;
    state.stats[k] = clamp(state.stats[k] + d, 0, 100);
  });
}

function handleChoice(optionIndex) {
  const step = state.currentFlow[state.stepIndex];
  const option = step.options[optionIndex];
  state.choices.push({ stepTitle: step.title, choice: option.label, effect: option.effect, note: option.note });
  updateStats(option.effect);

  if (step.key.includes("food_competition") && (option.effect.safety || 0) < 0) {
    state.flags.competitionTriggered = true;
    state.flags.competitionRisk += Math.abs(option.effect.safety);
  }
  if (step.key.includes("weather") && (option.effect.health || 0) < 0) {
    state.flags.weatherPenalty += Math.abs(option.effect.health);
  }

  state.stepIndex += 1;
  state.stepIndex >= state.currentFlow.length ? renderResult() : renderStep();
}

function renderStats() {
  const { health, hunger, safety } = state.stats;
  return `
    <section class="stats">
      <div class="stat-line">
        <div class="stat-label"><span>❤️ health（健康）</span><span>${health}</span></div>
        <div class="bar"><span style="width:${health}%; background:linear-gradient(90deg,#66b3ff,#7bd88f);"></span></div>
      </div>
      <div class="stat-line">
        <div class="stat-label"><span>🍽 hunger（饥饿）</span><span>${hunger}</span></div>
        <div class="bar"><span style="width:${100 - hunger}%; background:linear-gradient(90deg,#ffd166,#ff9f1c);"></span></div>
      </div>
      <div class="stat-line">
        <div class="stat-label"><span>🛡 safety（安全）</span><span>${safety}</span></div>
        <div class="bar"><span style="width:${safety}%; background:linear-gradient(90deg,#66b3ff,#7bd88f);"></span></div>
      </div>
    </section>
  `;
}

function renderHome() {
  setTheme("home");
  const app = document.getElementById("app");
  app.innerHTML = `
    <h1>Stray Animal Survival Simulator</h1>
    <h2>${BI("流浪动物生存模拟器 🐱🐶", "Stray Animal Survival Simulator 🐱🐶")}</h2>
    <p class="intro">${BI("通过互动选择感受流浪猫狗在食物短缺、极端天气和竞争风险下的一天，理解它们的生存困境。", "Experience one day of a stray cat or dog through choices, and understand food shortage, weather risks, and survival pressure.")}</p>
    <div class="row">
      <button class="primary" id="catBtn">${BI("体验流浪猫 🐱", "Play as Stray Cat 🐱")}</button>
      <button class="primary" id="dogBtn">${BI("体验流浪狗 🐶", "Play as Stray Dog 🐶")}</button>
    </div>
    <hr class="divider" />
    <h3>${BI("DeepSeek API 配置", "DeepSeek API Setup")}</h3>
    <p class="small">${BI("API 配置文件：", "API config file:")}<code>api-config.js</code>${BI("（已独立）", "(separate file)")}</p>
    <p class="small">${state.apiStatus || BI("已读取本地 API 配置。若调用失败会自动使用本地结局兜底。", "API config loaded. If request fails, local fallback result will be used.")}</p>
    <div class="row">
      <button id="testApiBtn">${BI("测试 API 联通", "Test API Connection")}</button>
    </div>
    <hr class="divider" />
    <h3>${BI("DeepSeek 流浪动物问答 💬", "DeepSeek Q&A on Stray Animals 💬")}</h3>
    <p class="small">${BI("你可以点击示例问题，或自己输入问题向 DeepSeek 提问。", "Use sample questions or type your own question to ask DeepSeek.")}</p>
    <div class="row">
      <button class="sample-q" data-q="中国大约有多少只流浪猫和流浪狗？请给出范围并说明不确定性。">${BI("中国有多少流浪猫狗？", "How many stray cats and dogs in China?")}</button>
      <button class="sample-q" data-q="流浪猫在城市中的主要生存困境有哪些？请按食物、疾病、天气和人为风险展开。">${BI("流浪猫的生存困境", "Survival challenges of stray cats")}</button>
      <button class="sample-q" data-q="普通人可以怎么保护流浪动物？请给出不伤害前提下的可执行建议。">${BI("怎么保护流浪动物？", "How can we protect strays?")}</button>
    </div>
    <div class="row">
      <textarea id="qaInput" class="qa-input" placeholder="${BI("例如：社区里看到流浪猫，我该怎么做才更科学？", "Example: What is the best scientific way to help a stray cat in my neighborhood?")}"></textarea>
    </div>
    <div class="row">
      <button id="askQaBtn">${BI("提问 DeepSeek", "Ask DeepSeek")}</button>
    </div>
    <div id="qaAnswerBox" class="result-box">${BI("问答结果会显示在这里。", "Q&A result will appear here.")}</div>
  `;
  document.getElementById("catBtn").onclick = () => startGame("cat");
  document.getElementById("dogBtn").onclick = () => startGame("dog");
  document.getElementById("testApiBtn").onclick = testApiConnection;
  document.getElementById("askQaBtn").onclick = askDeepSeekQuestion;
  document.querySelectorAll(".sample-q").forEach((btn) => {
    btn.onclick = () => {
      const q = btn.getAttribute("data-q") || "";
      const input = document.getElementById("qaInput");
      if (input) input.value = q;
      askDeepSeekQuestion();
    };
  });
}

function renderStep() {
  const app = document.getElementById("app");
  const step = state.currentFlow[state.stepIndex];
  const text = typeof step.dynamicText === "function" ? step.dynamicText() : step.text;
  app.innerHTML = `
    <h2>${state.animal === "cat" ? BI("🐱 流浪猫路线", "🐱 Stray Cat Route") : BI("🐶 流浪狗路线", "🐶 Stray Dog Route")}</h2>
    <p class="small">${BI("进度", "Progress")}：${state.stepIndex + 1} / ${state.currentFlow.length}</p>
    ${renderStats()}
    ${step.key.includes("weather") ? `<div class="event">⚠️ ${BI("极端天气事件触发，健康与安全可能快速波动。", "Extreme weather triggered, health and safety can change rapidly.")}</div>` : ""}
    <h3>${step.title}</h3>
    <p id="stepText"></p>
    <div class="row" id="choiceRow"></div>
  `;
  typeText(document.getElementById("stepText"), text, 22);

  const row = document.getElementById("choiceRow");
  step.options.forEach((op, idx) => {
    const btn = document.createElement("button");
    btn.textContent = op.label;
    btn.onclick = () => handleChoice(idx);
    row.appendChild(btn);
  });
}

async function renderResult() {
  const app = document.getElementById("app");
  app.innerHTML = `
    <h2>${BI("模拟结束", "Simulation Complete")} ${state.animal === "cat" ? "🐱" : "🐶"}</h2>
    ${renderStats()}
    <div class="event">
      ${state.flags.weatherTriggered ? `${BI("天气", "Weather")}：${getWeatherBi(state.flags.weatherType)}` : BI("天气：未触发", "Weather: not triggered")}；
      ${state.flags.competitionTriggered ? BI("发生食物竞争", "Food competition happened") : BI("未发生食物竞争", "No food competition")}
    </div>
    <h3>${BI("你的结局故事", "Your Story Ending")}</h3>
    <div class="result-box" id="endingBox">${BI("正在生成...", "Generating...")}</div>
    <h3 style="margin-top:16px;">${BI("教育意义反馈", "Educational Reflection")}</h3>
    <div class="result-box" id="eduBox">${BI("正在生成...", "Generating...")}</div>
    <hr class="divider" />
    <h3>${BI("现实启发与行动建议", "Real-world Actions")}</h3>
    <p>${BI("现实中流浪动物常常面临食物短缺、疾病风险、极端天气和资源竞争。人类可通过不伤害动物、提供食物、支持领养与绝育项目帮助它们。", "In reality, strays face food shortage, disease risk, extreme weather, and resource competition. People can help by avoiding harm, offering food and water, and supporting adoption and sterilization programs.")}</p>
    <div class="row">
      <button id="pathBtn">${BI("查看选择路径", "View Choice Path")}</button>
      <button id="homeBtn">${BI("返回首页", "Back to Home")}</button>
    </div>
  `;
  const endingEl = document.getElementById("endingBox");
  const eduEl = document.getElementById("eduBox");
  try {
    const ai = await callDeepSeekForEnding();
    if (ai) {
      typeText(endingEl, ai.ending, 16);
      typeText(eduEl, ai.education, 16);
    } else {
      const local = generateLocalEnding();
      typeText(endingEl, local.ending, 18);
      typeText(eduEl, local.education, 18);
    }
  } catch (e) {
    const local = generateLocalEnding();
    typeText(endingEl, local.ending, 18);
    typeText(eduEl, local.education, 18);
    console.warn("AI 结局调用失败，已使用本地模板", e);
  }

  document.getElementById("pathBtn").onclick = renderChoicePath;
  document.getElementById("homeBtn").onclick = renderHome;
}

function renderChoicePath() {
  const app = document.getElementById("app");
  const rows = state.choices.map((c, i) => {
    const effect = Object.entries(c.effect).map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}`).join("，");
    return `<div class="event"><strong>${i + 1}. ${c.stepTitle}</strong><br>${BI("选择", "Choice")}：${c.choice}<br>${BI("影响", "Impact")}：${effect}<br>${BI("说明", "Note")}：${c.note}</div>`;
  }).join("");
  app.innerHTML = `
    <h2>${BI("完整选择路径 🧭", "Full Choice Path 🧭")}</h2>
    ${renderStats()}
    ${rows}
    <div class="row"><button id="backResult">${BI("返回结果页", "Back to Result")}</button><button id="backHome">${BI("返回首页", "Back to Home")}</button></div>
  `;
  document.getElementById("backResult").onclick = renderResult;
  document.getElementById("backHome").onclick = renderHome;
}

function generateLocalEnding() {
  const { health, hunger, safety } = state.stats;
  const tag = [];
  if (health <= 25) tag.push(BI("生病", "illness"));
  if (hunger >= 75) tag.push(BI("虚弱", "weakness"));
  if (safety <= 25) tag.push(BI("受伤", "injury"));
  const main = tag.length ? BI(`你最终陷入${tag.join("、")}状态。`, `You ended up in ${tag.join(", ")} condition.`) : BI("你艰难但完整地熬过了这一天。", "You survived the day with difficulty but stayed intact.");
  const weatherLine = state.flags.weatherPenalty >= 10 ? BI("天气变化导致了身体不适。", "Extreme weather caused physical discomfort.") : BI("天气影响较轻。", "Weather impact remained mild.");
  const compLine = state.flags.competitionRisk >= 10 ? BI("食物争夺中你受到了伤害。", "You were hurt during food competition.") : BI("竞争造成的损伤较小。", "Competition caused limited harm.");
  return {
    ending: `${main}${weatherLine}${compLine}`,
    education: BI("模拟体现了食物短缺、疾病风险、极端天气与资源竞争。请不伤害动物，支持投喂、领养与绝育。", "This simulation reflects food shortage, disease risk, extreme weather, and competition. Please avoid harming animals and support feeding, adoption, and sterilization.")
  };
}

async function callDeepSeekForEnding() {
  const cfg = window.DEEPSEEK_CONFIG || {};
  if (!cfg.API_KEY) return null;
  const animal = state.animal === "cat" ? "流浪猫" : "流浪狗";
  const choiceTrace = state.choices.map((c, i) => ({
    round: i + 1,
    scene: c.stepTitle,
    choice: c.choice,
    impact: c.effect,
    note: c.note
  }));
  const statusProfile = {
    health: state.stats.health,
    hunger: state.stats.hunger,
    safety: state.stats.safety,
    healthRisk: state.stats.health <= 25 ? "高" : state.stats.health <= 45 ? "中" : "低",
    hungerRisk: state.stats.hunger >= 75 ? "高" : state.stats.hunger >= 55 ? "中" : "低",
    safetyRisk: state.stats.safety <= 25 ? "高" : state.stats.safety <= 45 ? "中" : "低",
    weatherEvent: state.flags.weatherTriggered ? state.flags.weatherType : "无",
    weatherPenalty: state.flags.weatherPenalty,
    competitionTriggered: state.flags.competitionTriggered,
    competitionRisk: state.flags.competitionRisk
  };

  const prompt = `
你是“流浪动物生存模拟器”的叙事与教育反馈生成器。请根据用户完整路径与指标，输出更真实、具体、具共情的结果。

任务：
1) 生成“个性化结局”1段（80字以内）
2) 生成“教育反馈”1段（80字以内）

要求：
- 结局要明确反映本次选择造成的后果（如天气致病、竞争受伤、饥饿加重等）。
- 教育反馈要指出现实问题：食物短缺、疾病风险、极端天气、资源竞争，并给出可执行的人类帮助方式。
- 语言简洁、真实、克制，不空泛。
- 只返回 JSON，不要返回其他解释文字。

输出 JSON 格式：
{"ending":"...","education":"...","reason_tags":["...","..."]}

模拟对象：${animal}
完整选择路径(JSON)：
${JSON.stringify(choiceTrace, null, 2)}

最终状态(JSON)：
${JSON.stringify(statusProfile, null, 2)}
`.trim();
  const resp = await fetch(cfg.API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.API_KEY}` },
    body: JSON.stringify({
      model: cfg.MODEL || "deepseek-chat",
      messages: [{ role: "system", content: "你是简洁的生存叙事助手。" }, { role: "user", content: prompt }],
      temperature: 0.7
    })
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) return null;
  try {
    const parsed = JSON.parse(content);
    const ending = String(parsed.ending || "").trim();
    const education = String(parsed.education || "").trim();
    if (!ending || !education) return null;
    return { ending: ending.slice(0, 120), education: education.slice(0, 120) };
  } catch {
    const lines = content.split("\n").filter(Boolean);
    return { ending: (lines[0] || generateLocalEnding().ending).slice(0, 120), education: (lines[1] || generateLocalEnding().education).slice(0, 120) };
  }
}

async function testApiConnection() {
  const cfg = window.DEEPSEEK_CONFIG || {};
  if (!cfg.API_KEY) {
    state.apiStatus = BI("未检测到 API_KEY。请检查 api-config.js。", "API_KEY not found. Please check api-config.js.");
    renderHome();
    return;
  }
  state.apiStatus = BI("API 测试中...", "Testing API...");
  renderHome();
  try {
    const r = await fetch(cfg.API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.API_KEY}` },
      body: JSON.stringify({
        model: cfg.MODEL || "deepseek-chat",
        messages: [{ role: "user", content: "回复：连接成功" }],
        temperature: 0
      })
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    state.apiStatus = `${BI("连接成功", "Connected")}: ${(d?.choices?.[0]?.message?.content || "OK").slice(0, 20)}`;
  } catch (e) {
    state.apiStatus = `${BI("连接失败", "Connection failed")}: ${e.message} ${BI("（仍可使用本地结局）", "(local fallback still available)")}`;
  }
  renderHome();
}

async function askDeepSeekQuestion() {
  const input = document.getElementById("qaInput");
  const box = document.getElementById("qaAnswerBox");
  const cfg = window.DEEPSEEK_CONFIG || {};
  if (!input || !box) return;
  const question = input.value.trim();
  if (!question) {
    box.textContent = BI("请先输入问题或点击示例问题。", "Please enter a question or click a sample question.");
    return;
  }
  if (!cfg.API_KEY) {
    box.textContent = BI("未检测到 API_KEY，请先检查 api-config.js。", "API_KEY not found. Please check api-config.js.");
    return;
  }
  box.textContent = BI("DeepSeek 正在思考中...", "DeepSeek is thinking...");
  try {
    const resp = await fetch(cfg.API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.API_KEY}`
      },
      body: JSON.stringify({
        model: cfg.MODEL || "deepseek-chat",
        messages: [
          {
            role: "system",
            content:
              "你是流浪动物保护科普助手。回答要准确、克制、可执行。涉及数量时说明估算范围与不确定性。控制在220字内。"
          },
          { role: "user", content: question }
        ],
        temperature: 0.5
      })
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const answer = data?.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error("空响应");
    typeText(box, answer, 12);
  } catch (e) {
    box.textContent = `${BI("问答失败", "Q&A failed")}: ${e.message}。${BI("请检查网络、API Key 或稍后重试。", "Please check network/API key or retry later.")}`;
  }
}

function setTheme(mode) {
  document.body.classList.remove("theme-home", "theme-cat", "theme-dog");
  if (mode === "cat") document.body.classList.add("theme-cat");
  else if (mode === "dog") document.body.classList.add("theme-dog");
  else document.body.classList.add("theme-home");
}

function getWeatherBi(weather) {
  if (weather === "暴雨🌧") return BI("暴雨🌧", "Heavy Rain 🌧");
  if (weather === "高温☀️") return BI("高温☀️", "Heat ☀️");
  if (weather === "寒冷❄️") return BI("寒冷❄️", "Cold ❄️");
  return weather || BI("未知", "Unknown");
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function typeText(el, text, speed = 20) {
  el.textContent = "";
  let i = 0;
  function tick() {
    if (i < text.length) {
      el.textContent += text[i++];
      setTimeout(tick, speed);
    }
  }
  tick();
}

renderHome();
