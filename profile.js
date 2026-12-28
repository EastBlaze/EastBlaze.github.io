(() => {
  const wheel = document.querySelector('.wheel svg');
  const hub = document.querySelector('.hub');
  const choices = document.querySelector('#choices');
  const summary = document.querySelector('#summary');
  const palette = ['#86c4ff', '#f6bd74', '#6fdbc3', '#c6a5ff', '#ffa7b0'];
  const names = {
    'video-scoover': '영상 검색',
    'pig-management': '양돈관리',
    'solar-dashboard': '태양광',
    'social-app': '소셜 앱',
    'activity-measurement': '운동량 측정'
  };

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function svg(tag, attributes) {
    const node = document.createElementNS(wheel.namespaceURI, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function point(radius, degrees) {
    const angle = degrees * Math.PI / 180;
    return [radius * Math.sin(angle), -radius * Math.cos(angle)];
  }

  function sector(group, inner, outer, start, end, label) {
    const large = end - start > 180 ? 1 : 0;
    const path = [
      'M', point(inner, start), 'L', point(outer, start),
      'A', outer, outer, 0, large, 1, point(outer, end),
      'L', point(inner, end), 'A', inner, inner, 0, large, 0, point(inner, start), 'Z'
    ];
    group.append(svg('path', { d: path.join(' ') }));
    const angle = (start + end) / 2;
    const [x, y] = point((inner + outer) / 2, angle);
    const radial = end - start < 40;
    const tilt = radial ? (angle > 180 ? angle - 270 : angle - 90)
      : (angle > 90 && angle < 270 ? angle - 180 : angle);
    const text = svg('text', { transform: 'translate(' + x + ' ' + y + ') rotate(' + tilt + ')' });
    if (radial && label.length > 9) {
      text.setAttribute('textLength', '63');
      text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
    text.textContent = label;
    group.append(text);
  }

  function show(project, index) {
    Array.from(choices.children).forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      wheel.children[i].classList.toggle('active', i === index);
    });
    hub.replaceChildren(element('strong', project.technologies.length), '사용 기술');
    const list = document.createElement('ul');
    for (const item of project.evidence) {
      const text = project.id === 'pig-management' && item.label === '인프라'
        ? 'AWS 사용량 분석 및 트래픽 경로 개선' : item.text;
      list.append(element('li', text));
    }
    const link = element('a', '이력서에서 프로젝트 보기 →');
    link.href = './#project-' + project.id;
    summary.replaceChildren(element('h2', project.title), list,
      element('p', project.technologies.join(' · ')), link);
  }

  function render(projects) {
    // Each outer segment represents one technology used in a project.
    const total = projects.reduce((sum, project) => sum + project.technologies.length, 0);
    const step = 360 / total;
    let angle = 0;
    projects.forEach((project, index) => {
      const name = names[project.id] || project.title;
      const color = palette[index % palette.length];
      const group = svg('g', { fill: color });
      const end = angle + step * project.technologies.length;
      sector(group, 68, 132, angle, end, name);
      project.technologies.forEach((tech, i) => {
        sector(group, 132, 206, angle + step * i, angle + step * (i + 1), tech);
      });
      angle = end;
      wheel.append(group);
      const button = element('button', name);
      button.style.setProperty('--project-color', color);
      choices.append(button);
      const select = () => show(project, index);
      group.addEventListener('click', select);
      button.addEventListener('click', select);
    });
    show(projects[0], 0);
  }

  fetch('./projects.json')
    .then(response => {
      if (!response.ok) throw new Error('Project data unavailable');
      return response.json();
    })
    .then(data => render(data.projects))
    .catch(() => {
      const link = element('a', '이력서에서 프로젝트 보기 →');
      link.href = './#projects';
      document.querySelector('#atlas').replaceChildren(link);
    });
})();
