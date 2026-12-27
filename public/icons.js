const shapes = {
 home:'M3 10 10.5 3.6Q12 2.3 13.5 3.6L21 10v9q0 2-2 2h-4.5v-7h-5v7H5q-2 0-2-2Z',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
 heart:'M12 21C7 17 2 14 2 8.6 2 2.8 9 1.3 12 6c3-4.7 10-3.2 10 2.6C22 14 17 17 12 21Z',
 bookmark:'M5 5q0-2 2-2h10q2 0 2 2v16l-7-4.4L5 21Z',
 send:'M21.3 3.1 2.7 10.4q-.9.4.1.8l8 2.1 2.2 8q.3.9.8 0l7.9-17.7q.4-.9-.4-.5ZM11 13l6-6',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.5 7.5l-2.9 6.1-6.1 2.9 2.9-6.1Z',
 settings:'M3 6h4m4 0h10M3 18h10m4 0h4M7 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0m6 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
 plus:'M5 12h14M12 5v14', x:'M6 6l12 12M6 18 18 6',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
 mute:'M11 4 5 9H2v6h3l6 5ZM16 10l5 5m0-5-5 5',
 sound:'M11 4 5 9H2v6h3l6 5ZM15 9q3 3 0 6m3-9q6 6 0 12',
 dots:'M5 12h.01M12 12h.01M19 12h.01',
 play:'M7 4v16l13-8Z',pause:'M8 5v14m8-14v14',
 music:'M9 17V6l11-2v11M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm11-2a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 ig:'M9 3h6q6 0 6 6v6q0 6-6 6H9q-6 0-6-6V9q0-6 6-6ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM17 7h.1',
 open:'M14 4h6v6m0-6L10 14M9 5H6q-2 0-2 2v11q0 2 2 2h11q2 0 2-2v-3',
 back:'M9 5l7 7-7 7',check:'M4 12l5 5L20 6',copy:'M9 9h11v12H9ZM5 15H3V3h11v2',
 history:'M4 5v5h5M4 10a8.6 8.6 0 1 1 1 7M12 8v5l3 2',
 hide:'M3 3l18 18M10 5q7-1 12 7l-3 4M6 7l-4 5q5 8 14 6',
 repeat:'M3 12a9 9 0 1 1 3 7M3 5v7h6'
}
export const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-width="'+(['dots','pause'].includes(name)?3.4:1.8)+'"><path d="'+shapes[name]+'"/></svg>'
