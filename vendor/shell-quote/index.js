'use strict';

function quote(xs) {
  return xs
    .map(function (s) {
      if (s && typeof s === 'object') {
        return s.op.replace(/(.)/g, '\\$1');
      }
      s = String(s);
      if (/["\s]/.test(s) && !/'/.test(s)) {
        return "'" + s.replace(/(['\\])/g, '\\$1') + "'";
      }
      if (/["'\s]/.test(s)) {
        return '"' + s.replace(/(["\\$`!])/g, '\\$1') + '"';
      }
      return s.replace(/([A-Za-z]:)?([#!"$&'()*,:;<=>?@[\\\]^`{|}])/g, '$1\\$2');
    })
    .join(' ');
}

var CONTROL = '(?:' + ['\\|\\|', '\\&\\&', ';;', '\\|\\&', '\\<\\(', '\\<\\<\\<', '>>', '>\\&', '<\\&', '[&;()|<>]'].join('|') + ')';
var controlRE = new RegExp('^' + CONTROL + '$');
var META = '|&;()<> \\t';
var SINGLE_QUOTE = '"((\\\\"|[^"])*?)"';
var DOUBLE_QUOTE = "'((\\\\'|[^'])*?)'";
var hash = /^#$/;

function parseInternal(s, env, opts) {
  var chunker = new RegExp(
    [
      '(' + CONTROL + ')',
      '(' + META + '|' + SINGLE_QUOTE + '|' + DOUBLE_QUOTE + '|[^\\s\'"' + META + '])+',
    ].join('|'),
    'g'
  );
  var matches = s.match(chunker) || [];
  var commented = false;

  if (!matches) {
    return [];
  }
  if (!env) {
    env = {};
  }
  if (!opts) {
    opts = {};
  }

  return matches
    .map(function (match) {
      if (commented) {
        return undefined;
      }
      if (controlRE.test(match)) {
        return { op: match };
      }

      var quoteChar = '';
      var esc = false;
      var out = '';
      var isGlob = false;
      var i;

      function parseEnvVar() {
        i += 1;
        var varend;
        var varname;
        var char = match.charAt(i);

        if (char === '{') {
          i += 1;
          if (match.charAt(i) === '}') {
            throw new Error('Bad substitution: ' + match.slice(i - 2, i + 1));
          }
          varend = match.indexOf('}', i);
          if (varend < 0) {
            throw new Error('Bad substitution: ' + match.slice(i));
          }
          varname = match.slice(i, varend);
          i = varend;
        } else if (/[*@#?$!_-]/.test(char)) {
          varname = char;
          i += 1;
        } else {
          var slicedFromI = match.slice(i);
          varend = slicedFromI.match(/[^\w\d_]/);
          if (!varend) {
            varname = slicedFromI;
            i = match.length;
          } else {
            varname = slicedFromI.slice(0, varend.index);
            i += varend.index - 1;
          }
        }
        return getVar(null, '', varname);
      }

      function getVar(_, pre, key) {
        var r = typeof env === 'function' ? env(key) : env[key];
        if (typeof r === 'undefined' && key != '') {
          r = '';
        } else if (typeof r === 'undefined') {
          r = '$';
        }
        if (typeof r === 'object') {
          return pre + '\0' + JSON.stringify(r) + '\0';
        }
        return pre + r;
      }

      for (i = 0; i < match.length; i++) {
        var c = match.charAt(i);
        isGlob = isGlob || (!quoteChar && (c === '*' || c === '?'));
        if (esc) {
          out += c;
          esc = false;
        } else if (quoteChar) {
          if (c === quoteChar) {
            quoteChar = '';
          } else if (quoteChar == "'") {
            out += c;
          } else {
            if (c === '\\') {
              i += 1;
              c = match.charAt(i);
              if (c === '"' || c === '\\' || c === '$' || c === '`') {
                out += c;
              } else {
                out += '\\' + c;
              }
            } else if (c === '$') {
              out += parseEnvVar();
            } else {
              out += c;
            }
          }
        } else if (c === '"' || c === "'") {
          quoteChar = c;
        } else if (controlRE.test(c)) {
          return { op: match };
        } else if (hash.test(c)) {
          commented = true;
          var commentObj = { comment: s.slice(match.index + i + 1) };
          if (out.length) {
            return [out, commentObj];
          }
          return [commentObj];
        } else if (c === '\\') {
          esc = true;
        } else if (c === '$') {
          out += parseEnvVar();
        } else {
          out += c;
        }
      }

      if (isGlob) {
        return { op: 'glob', pattern: out };
      }
      return out;
    })
    .reduce(function (prev, arg) {
      return typeof arg === 'undefined' ? prev : prev.concat(arg);
    }, []);
}

function parse(s, env, opts) {
  return parseInternal(s, env, opts);
}

exports.quote = quote;
exports.parse = parse;
