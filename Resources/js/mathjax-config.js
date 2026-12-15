window.MathJax = {
    startup: { typeset: false },
    tex: {
        inlineMath: [['$', '$'], ['\\(', '\\)']],
        displayMath: [['$$', '$$'], ['\\[', '\\]']],
        packages: { '[-]': ['autoload', 'require', 'html', 'configmacros'] }
    },
    svg: { fontCache: 'local' }
};
