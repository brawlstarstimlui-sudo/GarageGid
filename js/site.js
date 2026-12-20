'use strict';

const page = document.body.dataset.page;
const carName = car => [car.brand, car.model].join(' ');
const carUrl = car => 'car.html?id=' + encodeURIComponent(car.id);
const formatNumber = new Intl.NumberFormat('ru-RU');
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function bounds(price) {
  const values = Array.isArray(price) ? price : String(price).match(/\d+/g) || [];
  const [min, max = min] = values.map(Number);
  return [min, max];
}

function priceText(car) {
  const [min, max] = bounds(car.price);
  if (!Number.isFinite(min)) return 'Цена не указана';
  return (min === max ? formatNumber.format(min) :
    formatNumber.format(min) + '–' + formatNumber.format(max)) + ' тыс. ₽';
}

const types = {
  sedan: 'Седан', hatch: 'Хэтчбек', wagon: 'Универсал', liftback: 'Лифтбек',
  coupe: 'Купе', suv: 'Кроссовер / внедорожник', minivan: 'Минивэн', van: 'Фургон'
};
const tags = car => car.tags.split(/\s+/);
const classOf = car => tags(car).find(tag => Object.hasOwn(types, tag)) || 'hatch';

function matchesBody(car, type) {
  const words = {sedan: 'седан', hatch: 'хэтч', wagon: 'универсал', liftback: 'лифтбек',
    coupe: 'купе', suv: 'кроссовер', minivan: 'минивэн', van: 'фургон'};
  return classOf(car) === type || car.body.toLowerCase().includes(words[type]);
}

const aliases = {
  audi: 'ауди', bmw: 'бмв', chevrolet: 'шевроле', citroen: 'ситроен', daewoo: 'дэу',
  ford: 'форд', honda: 'хонда', hyundai: 'хёндай хендай хундай', kia: 'киа',
  lada: 'лада ваз', mazda: 'мазда', mitsubishi: 'митсубиси мицубиси', nissan: 'ниссан',
  opel: 'опель', peugeot: 'пежо', renault: 'рено реноо ренаулт', skoda: 'шкода',
  subaru: 'субару', suzuki: 'сузуки', toyota: 'тойота тоета', volkswagen: 'фольксваген фольц vw',
  logan: 'логан логон reno logan renologan', corolla: 'королла корола', focus: 'фокус',
  solaris: 'солярис', rio: 'рио', granta: 'гранта', priora: 'приора',
  matiz: 'матиз', sandero: 'сандеро', duster: 'дастер', golf: 'гольф'
};
const normalize = value => value.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();

function searchable(car) {
  const words = normalize(carName(car)).split(' ');
  return normalize([carName(car), car.id, ...words.map(word => aliases[word] || '')].join(' '));
}

function card(car, manual = false) {
  const name = escapeHtml(carName(car));
  return '<a class="card" href="' + carUrl(car) + (manual ? '#service' : '') + '">' +
    '<span class="card-photo"><img src="img/' + encodeURIComponent(car.id) + '.jpg" alt="" loading="lazy" decoding="async"></span>' +
    '<div class="card-content"><h3>' + name + '</h3><small>' + escapeHtml(car.gen) +
    '</small><div class="card-bottom"><strong>' + escapeHtml(manual ? types[classOf(car)] : priceText(car)) +
    '</strong><span class="card-action">' + (manual ? 'Обслуживание' : 'Обзор') + ' <span class="arrow" aria-hidden="true">→</span></span></div></div></a>';
}

function renderCatalog() {
  const query = document.querySelector('#query');
  const brand = document.querySelector('#brand');
  const body = document.querySelector('#body');
  const budget = document.querySelector('#budget');
  const sort = document.querySelector('#sort');
  const grid = document.querySelector('#grid');
  const count = document.querySelector('#count');
  const catalog = document.querySelector('#catalog');
  const form = document.querySelector('.search');
  const brands = [...new Set(CARS.map(car => car.brand))].sort();
  brands.forEach(value => brand.add(new Option(value, value)));
  if (body) Object.entries(types).forEach(([key, label]) => body.add(new Option(label, key)));
  const entries = CARS.map(car => ({car, text: searchable(car)}));

  const params = new URLSearchParams(location.search);
  const preset = params.get('budget');
  if (budget && [...budget.options].some(option => option.value === preset)) budget.value = preset;

  document.querySelectorAll('[data-preset-count]').forEach(label => {
    const limit = Number(label.dataset.presetCount);
    const total = CARS.filter(car => bounds(car.price)[0] <= limit).length;
    label.textContent = 'Моделей в подборке: ' + total;
  });

  const filterToggle = document.querySelector('.filter-toggle');
  const filterPanel = document.querySelector('#catalog-filters');
  filterToggle?.addEventListener('click', () => {
    const open = filterPanel.classList.toggle('is-open');
    filterToggle.setAttribute('aria-expanded', String(open));
    filterToggle.lastElementChild.textContent = open ? '−' : '+';
  });

  const more = document.querySelector('#more');
  const batchSize = 16;
  let results = [];
  let visible = 0;

  function updateCount() {
    count.textContent = 'Показано ' + visible + ' из ' + results.length;
    if (more) {
      more.hidden = visible >= results.length;
      more.textContent = 'Показать ещё ' + Math.min(batchSize, results.length - visible);
    }
  }

  function render() {
    const words = normalize(query.value).split(' ').filter(Boolean);
    const list = entries.filter(({car, text}) =>
      words.every(word => text.includes(word)) &&
      (!brand.value || car.brand === brand.value) &&
      (!body?.value || matchesBody(car, body.value)) &&
      (!budget?.value || bounds(car.price)[0] <= Number(budget.value))
    ).map(({car}) => car);

    if (sort?.value === 'price') list.sort((a, b) => bounds(a.price)[0] - bounds(b.price)[0]);
    if (sort?.value === 'name') list.sort((a, b) => carName(a).localeCompare(carName(b), 'ru'));
    results = list;
    visible = more ? Math.min(batchSize, list.length) : list.length;
    grid.innerHTML = list.length ? list.slice(0, visible).map(car => card(car, page === 'manuals')).join('') :
      '<p class="empty">По этому запросу ничего не нашлось. Измените запрос или уберите фильтр.</p>';
    updateCount();
  }

  more?.addEventListener('click', () => {
    const start = visible;
    const next = results.slice(start, start + batchSize);
    grid.insertAdjacentHTML('beforeend', next.map(car => card(car)).join(''));
    visible += next.length;
    grid.children[start]?.focus();
    updateCount();
  });

  query.addEventListener('input', render);
  [brand, body, budget, sort].filter(Boolean).forEach(control => control.addEventListener('change', render));
  form?.addEventListener('submit', event => {
    event.preventDefault();
    render();
    query.blur();
    catalog.scrollIntoView();
  });
  document.querySelector('#reset')?.addEventListener('click', () => {
    [query, brand, body, budget, sort].forEach(control => { control.value = ''; });
    render();
  });
  render();
}

function alternatives(car) {
  const [low, high] = bounds(car.price);
  const mid = (low + high) / 2;
  const type = classOf(car);
  return CARS.filter(other => other.id !== car.id).map(other => {
    const [min, max] = bounds(other.price);
    const gap = Math.max(0, min - high, low - max);
    const midpoint = Math.abs((min + max) / 2 - mid);
    return {other, score: (classOf(other) === type ? 0 : 1.5) + (gap * 2 + midpoint) / Math.max(mid, 1)};
  }).sort((a, b) => a.score - b.score).slice(0, 4).map(({other}) => other);
}

const modelNotes = {
  logan: 'Сравнивайте машины одного поколения и с одинаковой коробкой. На осмотре попросите показать документы по замене ГРМ для выбранного двигателя и внимательно проверьте пороги и днище.',
  corolla: 'Уточните тип коробки по документам и VIN. На пробной поездке сравните работу холодной и прогретой трансмиссии и проверьте историю регламентного обслуживания.',
  focus2: 'Осмотрите задние арки и пороги при хорошем освещении. На пробной поездке проверьте шумы подвески и работу климатической системы.',
  'audi-80-b3': 'Начните с состояния кузова и истории ремонта. Уточните код мотора и тип системы питания до заказа запчастей или выбора руководства.',
  'audi-80-b4': 'Сверьте код двигателя и тип привода. Осмотрите следы старого кузовного ремонта, проверяйте работу электрики по одному потребителю.'
};

function commonInspection(car) {
  const type = classOf(car);
  if (type === 'suv') return 'Попросите осмотреть днище, приводы и шины на подъёмнике. Если установлен полный привод, уточните, как обслуживали его узлы.';
  if (type === 'minivan' || type === 'van') return 'Проверьте направляющие дверей, крепления сидений и пол багажника. Уточните, возили ли на машине тяжёлые грузы.';
  if (['hatch', 'wagon', 'liftback'].includes(type)) return 'Осмотрите проём багажника, уплотнители и ниши под ковром. Проверьте замок пятой двери и задний стеклоочиститель, если он установлен.';
  return 'Осмотрите пороги, арки и пол багажника. Сравните зазоры кузова с обеих сторон и попросите показать историю кузовных ремонтов.';
}

const manuals = {
  logan: ['Renault Logan X52 · руководство владельца, испанский', 'https://cdn.group.renault.com/ren/ar/manuales/logan/X52_NU_1076-8_ESP_201702.pdf'],
  corolla: ['Toyota Corolla 2009 · руководство владельца, рынок США', 'https://www.toyota.com/owners/warranty-owners-manuals/vehicle/corolla/2009'],
  focus2: ['Ford Focus C307 · руководства европейских версий', 'https://www.ford.co.uk/support/owner-manuals/owner-manuals-sitemap']
};

function manufacturerGuide(id) {
  const guide = manuals[id];
  if (!guide) return '';
  const [label, url] = guide;
  const steps = id === 'logan' ? `
    <details><summary>Замена передних щёток · Logan X52 с фиксатором-язычком</summary>
      <p>Проверьте форму крепления по схеме в руководстве, прежде чем покупать щётки.</p>
      <ol><li>Поставьте дворники в исходное положение и выключите зажигание.</li>
      <li>Приподнимите поводок. Нажмите язычок и сдвиньте щётку, чтобы освободить её. Придерживайте поводок, чтобы он не ударил по стеклу.</li>
      <li>Защёлкните новую щётку и проверьте фиксацию. Опустите поводок и проверьте очистку на мокром стекле.</li></ol></details>` : '';
  return `${steps}<p class="note"><a class="source" href="${url}">${label} ↗</a>. Сверьте рынок, год и модификацию.</p>`;
}

function spec(label, value) {
  return '<div><dt>' + escapeHtml(label) + '</dt><dd>' + escapeHtml(value) + '</dd></div>';
}

function comparison(car, similar) {
  const row = (model, selected) => {
    const name = escapeHtml(carName(model));
    const modelCell = selected ? `<span role="cell"><strong>${name}</strong></span>` :
      `<a role="cell" href="${carUrl(model)}"><span>${name} ↗</span></a>`;
    return `<div role="row" class="compare-row ${selected ? 'compare-current' : ''}">${modelCell}
      <span role="cell">${escapeHtml(priceText(model))}</span>
      <span role="cell">${escapeHtml(types[classOf(model)])}</span></div>`;
  };
  return `<div class="compare"><h3 id="compare-title">Сравнение моделей</h3>
    <div class="compare-rows" role="table" aria-labelledby="compare-title">
      <div role="row" class="compare-row compare-head"><span role="columnheader">Модель</span>
        <span role="columnheader">Ориентир по цене</span><span role="columnheader">Кузов</span></div>
      ${row(car, true)}${similar.map(model => row(model, false)).join('')}
    </div></div>`;
}

const verifiedSpecs = {
  "logan": {
    "scope": "Logan II, седан · российский рынок",
    "source": "Брошюра Renault",
    "url": "https://cdn.group.renault.com/ren/ru/logan/new/logan.pdf.asset.pdf/4652d65528.pdf#page=4",
    "specs": {
      "Топливо": "Бензин",
      "Топливный бак": "50 л",
      "Багажник": "510 л",
      "Габариты (Д × Ш × В)": "4359 × 1733 × 1517 мм",
      "Колёсная база": "2634 мм",
      "Клиренс": "155 мм с нагрузкой / 172 мм без нагрузки",
      "Шины по брошюре": "185/65 R15"
    },
    "versions": [
      [
        "1.6 · 82 л.с. · 5МТ",
        9.4,
        5.7,
        7.1,
        13.9
      ],
      [
        "1.6 · 102 л.с. · 4АТ",
        10.9,
        6.7,
        8.4,
        11.7
      ],
      [
        "1.6 · 113 л.с. · 5МТ",
        8.5,
        5.6,
        6.6,
        10.7
      ]
    ]
  },
  "corolla": {
    "scope": "Corolla 2009, седан · рынок США · замеры EPA, пересчёт из US mpg",
    "source": "База EPA",
    "url": "https://www.fueleconomy.gov/feg/bymodel/2009_toyota_corolla.shtml",
    "specs": {
      "Топливо": "Бензин",
      "Привод (1.8 АКП)": "Передний",
      "Багажник (1.8 АКП, методика EPA)": "около 340 л"
    },
    "versions": [
      [
        "1.8 · 4АТ",
        8.7,
        6.7,
        7.8
      ],
      [
        "1.8 · 5МТ",
        9,
        6.7,
        7.8
      ]
    ]
  },
  "focus2": {
    "scope": "Focus II, седан 2008 · британская спецификация",
    "source": "Брошюра Ford Focus 2008 (архив)",
    "url": "https://autocatalogarchive.com/wp-content/uploads/2018/02/Ford-Focus-2008-UK.pdf#page=26",
    "specs": {
      "Топливо указанных версий": "Бензин",
      "Топливный бак": "55 л",
      "Багажник": "467 л с полноразмерной запаской / 526 л с докаткой",
      "Габариты без зеркал": "4481 × 1839 × 1497 мм",
      "Диаметр разворота": "10,4 м"
    },
    "versions": [
      [
        "1.6 Duratec · 100 л.с. · 5МТ",
        8.7,
        5.5,
        6.7,
        12
      ],
      [
        "1.6 Duratec · 100 л.с. · 4АТ",
        10.6,
        6,
        7.7,
        13.7
      ],
      [
        "2.0 Duratec · 145 л.с. · 5МТ",
        9.8,
        5.4,
        7.1,
        9.3
      ],
      [
        "2.0 Duratec · 145 л.с. · 4АТ",
        11.2,
        6.1,
        8,
        10.8
      ]
    ]
  },
  "granta": {
    "scope": "Granta, седан · версии из брошюры LADA",
    "source": "Брошюра LADA Granta",
    "url": "https://static.lada.ru/files/brochures/models_pdf/Granta_sedan-brochures.pdf#page=7",
    "specs": {
      "Топливо": "Бензин",
      "Топливный бак": "50 л",
      "Багажник": "520 л / 815 л со сложенными сиденьями",
      "Габариты (Д × Ш × В)": "4268 × 1700 × 1500 мм",
      "Колёсная база": "2476 мм",
      "Клиренс без нагрузки": "180 мм у 5МТ и 5АМТ / 165 мм у 4АТ"
    },
    "versions": [
      [
        "1.6 · 87 л.с. · 5МТ",
        9.1,
        5.3,
        6.8,
        11.6
      ],
      [
        "1.6 · 98 л.с. · 4АТ",
        9.9,
        6.1,
        7.2,
        13.1
      ],
      [
        "1.6 · 106 л.с. · 5АМТ",
        8.7,
        5.2,
        6.57,
        12
      ]
    ]
  },
  "duster": {
    "scope": "Duster I · российский рынок, каталог 2019",
    "source": "Брошюра Renault Duster",
    "url": "https://cdn.group.renault.com/ren/ru/personal-cars/prices/2019/19_DUSTER-Pricelist-20191029.pdf.asset.pdf/de430739fb.pdf#page=8",
    "specs": {
      "Топливный бак": "50 л",
      "Багажник": "475 л у 4×2 / 408 л у полного привода",
      "Клиренс": "205 мм у 4×2 / 210 мм у полного привода",
      "Длина × ширина без зеркал": "4315 × 1822 мм",
      "Высота": "1625 мм без рейлингов / 1695 мм с рейлингами"
    },
    "versions": [
      [
        "1.6 бензин · 5МТ · 4×2",
        9.3,
        6.3,
        7.4,
        10.9
      ],
      [
        "1.6 бензин · 6МТ · 4×4",
        9.1,
        6.8,
        7.6,
        12.5
      ],
      [
        "2.0 бензин · 4АТ · 4×4",
        11.3,
        7.2,
        8.7,
        11.5
      ],
      [
        "2.0 бензин · 6МТ · 4×4",
        10.1,
        6.5,
        7.8,
        10.3
      ],
      [
        "1.5 дизель · 6МТ · 4×4",
        5.9,
        5,
        5.3,
        13.2
      ]
    ]
  },
  "sandero": {
    "scope": "Sandero II, рестайлинг · российский рынок",
    "source": "Брошюра Renault Sandero",
    "url": "https://cdn.group.renault.com/ren/ru/sandero/Brochure_Sandero_Facelift_2019.12.10.pdf.asset.pdf/1581687674123.pdf#page=12",
    "specs": {
      "Топливо": "Бензин",
      "Топливный бак": "50 л"
    },
    "versions": [
      [
        "1.6 · 82 л.с. · 5МТ",
        9.4,
        5.7,
        7.1,
        13.9
      ],
      [
        "1.6 · 113 л.с. · 5МТ",
        8.5,
        5.6,
        6.6,
        10.7
      ],
      [
        "1.6 · 102 л.с. · 4АТ",
        11.4,
        6.7,
        8.6,
        11.9
      ]
    ]
  },
  "kia-rio-3": {
    "scope": "Rio III, хэтчбек · сингапурская спецификация",
    "source": "Брошюра Kia Rio",
    "url": "https://www.kia.com/content/dam/kwcms/sg/en/pdf/Rio%205-door-brochure.pdf#page=10",
    "specs": {
      "Топливо": "Бензин",
      "Габариты (Д × Ш × В)": "4050 × 1720 × 1455 мм",
      "Колёсная база": "2570 мм",
      "Клиренс по брошюре": "140 мм",
      "Расход по брошюре (цикл и КПП не указаны)": "5,7 л/100 км",
      "Двигатель в брошюре": "1.4 Gamma · 107 л.с."
    },
    "versions": []
  }
};

// Figures belong to the market and version named in each source.
const decimal = new Intl.NumberFormat('ru-RU', {minimumFractionDigits: 1, maximumFractionDigits: 2});
const litres = value => decimal.format(value);

function fuelRows(versions) {
  const hasAcceleration = versions.some(version => version[4] != null);
  const fields = hasAcceleration ? ['Город', 'Трасса', 'Смешанный', '0–100 км/ч'] : ['Город', 'Трасса', 'Смешанный'];
  return `<div class="fuel-versions">
    ${versions.map(([version, ...values]) => `<article class="fuel-version">
      <h3>${escapeHtml(version)}</h3>
      <dl>${fields.map((field, index) => {
        const value = values[index];
        const unit = index === 3 ? ' с' : ' л/100 км';
        return value == null ? '' : spec(field, litres(value) + unit);
      }).join('')}</dl>
    </article>`).join('')}
  </div>`;
}

function fuelSection(car) {
  const data = Object.hasOwn(verifiedSpecs, car.id) ? verifiedSpecs[car.id] : null;
  const source = data && `<p class="note"><a class="source" href="${data.url}">${escapeHtml(data.source)} ↗</a></p>`;
  return `<section class="subsection technical" id="fuel">
    <h2>Расход и характеристики</h2>
    ${data ? `<p class="fuel-scope">${escapeHtml(data.scope)}</p>
      ${data.versions.length ? fuelRows(data.versions) : ''}
      <article class="panel fuel-details"><h3>Технические данные</h3>
        <dl>${Object.entries(data.specs).map(([label, value]) => spec(label, value)).join('')}</dl>
        ${source}<p class="muted note">Цифры относятся к указанным версиям. Фактический расход зависит от состояния машины, маршрута и условий поездки.</p>
      </article>` : `<article class="panel"><h3>Паспортный расход</h3>
        <p>Подтверждённых цифр для этой модели пока нет. Для сверки понадобятся год, двигатель и коробка конкретной машины.</p></article>`}
    <details class="panel fuel-calculator">
      <summary>Посчитать расход или стоимость поездки</summary>
      <form class="fuel-form">
        <label>Расстояние, км<input name="distance" type="number" min="0.1" max="1000000" step="any" inputmode="decimal" placeholder="Например, 500"></label>
        <label>Расход, л/100 км<input name="rate" type="number" min="0.1" max="100" step="any" inputmode="decimal" placeholder="Например, 7,5"></label>
        <label>Цена топлива, ₽/л<input name="price" type="number" min="0" max="10000" step="any" inputmode="decimal" placeholder="По желанию"></label>
        <label>Ушло топлива, л<input name="used" type="number" min="0.1" max="1000000" step="any" inputmode="decimal" placeholder="Для замера расхода"></label>
        <output class="fuel-output" aria-live="polite">Введите расстояние и расход или объём потраченного топлива.</output>
      </form>
    </details>
  </section>`;
}

function setupFuelCalculator() {
  const form = document.querySelector('.fuel-form');
  const output = form.querySelector('output');
  const read = name => {
    const field = form.elements.namedItem(name);
    return field.validity.valid ? field.valueAsNumber : NaN;
  };
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', () => {
    const distance = read('distance');
    const rate = read('rate');
    const price = read('price');
    const used = read('used');
    const parts = [];
    if (distance > 0 && used > 0) parts.push('Фактический расход: ' + litres(used / distance * 100) + ' л/100 км.');
    const total = distance > 0 && rate > 0 ? distance * rate / 100 : used;
    if (total > 0) parts.push('Топливо: ' + litres(total) + ' л.');
    if (Number.isFinite(price) && total > 0) parts.push('Стоимость: ' + formatNumber.format(Math.round(total * price)) + ' ₽.');
    output.textContent = parts.join(' ') || 'Введите расстояние и расход или объём потраченного топлива.';
  });
}

function renderModel() {
  const target = document.querySelector('#car');
  const id = new URLSearchParams(location.search).get('id');
  const car = CARS.find(item => item.id === id);
  if (!car) {
    target.innerHTML = '<div class="panel"><h1>Модель не найдена</h1><p>Выберите автомобиль в каталоге.</p></div>';
    return;
  }
  const name = escapeHtml(carName(car));
  const similar = alternatives(car);
  document.title = carName(car) + ' · ГаражГид';
  target.innerHTML = `
    <div class="model-top"><img src="img/${encodeURIComponent(car.id)}.jpg" alt="${name}">
      <div class="model-title"><p class="eyebrow">${escapeHtml(types[classOf(car)])}</p><h1>${name}</h1>
        <p>${escapeHtml(car.gen)}</p><p class="model-price">${priceText(car)}</p><p class="muted">Ориентир по цене на вторичном рынке</p></div></div>
    <nav class="jump" aria-label="Разделы обзора"><a href="#overview">Обзор</a><a href="#fuel">Расход</a><a href="#inspection">Перед покупкой</a><a href="#service">Обслуживание</a><a href="#similar">Похожие</a></nav>
    <section class="subsection" id="overview"><h2>О модели</h2><div class="columns">
      <article class="panel"><h3>Краткий обзор</h3><p>${escapeHtml(car.summary)}</p></article>
      <article class="panel"><h3>Характеристики</h3><dl>${spec('Годы и поколение', car.gen)}${spec('Кузов', car.body)}${spec('Двигатели', car.eng)}${spec('Коробки передач', car.trans)}</dl></article>
    </div></section>
    ${fuelSection(car)}<h2>Перед покупкой</h2><div class="columns">
      <article class="panel"><h3>${modelNotes[id] ? 'Что проверить у этой модели' : 'Осмотр кузова'}</h3><p>${escapeHtml(modelNotes[id] || commonInspection(car))}</p></article>
      <article class="panel"><h3>Пробная поездка и документы</h3><p>Сверьте VIN и документы, запросите заказ-наряды. Послушайте холодный запуск, проследите за предупреждениями на панели, проверьте переключения во время поездки.</p><p>Перед покупкой закажите независимую диагностику. Для сметы запросите цены деталей и работ по VIN.</p></article>
    </div></section>
    <section class="subsection" id="service"><h2>Обслуживание</h2><div class="panel">
      <p class="muted">Чек-лист владельца. Точные интервалы, допуски и процедуры сверяйте с заводским руководством для вашей версии.</p>
      <details open><summary>Как определить свою модификацию</summary><p>Для этой модели в каталоге указаны двигатели ${escapeHtml(car.eng)} и коробки ${escapeHtml(car.trans)}. По VIN, документам и маркировке определите точные коды агрегатов.</p></details>
      <details><summary>Что проверить при неизвестной истории ТО</summary><p>Соберите чеки и записи, проверьте уровни жидкостей по инструкции производителя и составьте список работ, для которых нет подтверждения. Уточните тип привода ГРМ и его регламент для конкретного двигателя.</p></details>
      <details><summary>Расходники и подбор деталей</summary><p>Подбирайте фильтры, жидкости и детали по VIN и модификации. Сверяйте допуски и номера деталей с документацией производителя перед покупкой.</p></details>
      <details><summary>Что сообщить сервису о неисправности</summary><p>Запишите, когда появляется симптом: на холодную или после прогрева, при разгоне или на холостом ходу. Сфотографируйте предупреждения приборной панели. Передайте записи мастеру вместе с историей недавних работ.</p></details>
      ${manufacturerGuide(id)}
    </div></section>
    <section class="subsection" id="similar"><h2>Похожие по цене и кузову</h2><p class="note">Подбор учитывает тип кузова и близость диапазонов цен.</p>
      <div class="grid">${similar.map(other => card(other)).join('')}</div>${comparison(car, similar)}</section>`;
  setupFuelCalculator();(location.hash.slice(1))?.scrollIntoView();
}

if (page === 'car') renderModel();
else renderCatalog();

