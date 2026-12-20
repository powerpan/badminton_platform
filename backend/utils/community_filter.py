"""球友圈按短语匹配，保留原文供用户修改。"""
import re
import unicodedata

from utils.response import ApiError

WORD_KEY = 'community_sensitive_words'
DEFAULT_WORDS = '赌博,赌球,博彩,网络赌场,色情,裸聊,招嫖,刷单返利,代开发票,高利贷,毒品,诈骗引流,傻逼,操你妈,去死吧'
WORD_DESCRIPTION = '球友圈敏感词，多个词用逗号或换行分隔。修改后对新动态生效。'


def normalized(text):
    return ''.join(ch for ch in unicodedata.normalize('NFKC', text).casefold() if ch.isalnum())


def parse_words(value):
    if not isinstance(value, str) or len(value) > 255:
        raise ApiError(400, '敏感词表应为不超过 255 个字符的文本')
    words = {}
    for phrase in re.split(r'[,，、;；\s]+', value.strip()):
        if not phrase:
            continue
        key = normalized(phrase)
        if not key:
            raise ApiError(400, '敏感词须包含文字或数字')
        words.setdefault(key, phrase)
    if not words:
        raise ApiError(400, '请至少保留一个敏感词')
    return words


def check_post(content, value):
    text = normalized(content)
    for key, phrase in parse_words(value).items():
        if key in text:
            raise ApiError(400, f'动态含有敏感词“{phrase}”，请修改后再发布')
