// Optional local comparison views, using the unchanged real catalogue photographs.
(() => {const palette=new URLSearchParams(location.search).get('palette');if(['natural','fashion'].includes(palette))document.documentElement.dataset.palette=palette;})();
