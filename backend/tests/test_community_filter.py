import unittest
from unittest.mock import AsyncMock, patch

from services import community_service
from services.config_service import validate_config_value
from utils.community_filter import WORD_KEY, check_post
from utils.response import ApiError


class CommunityFilterTests(unittest.IsolatedAsyncioTestCase):
    def test_normalization_and_duplicates(self):
        words = validate_config_value(WORD_KEY, '刷单，刷单、VIP群\n刷单')
        self.assertEqual(words, '刷单,VIP群')
        for content in ['刷 单', '刷\u200b单', 'ＶiＰ.群', '刷🏸单']:
            with self.subTest(content=content), self.assertRaises(ApiError):
                check_post(content, words)
        check_post('周六有单打吗？VIP场还有空位。', words)

    def test_reject_unusable_config(self):
        for value in (None, [], '   ', '。', '，、', 'a'*256):
            with self.subTest(value=value), self.assertRaises(ApiError):
                validate_config_value(WORD_KEY, value)

    async def test_no_write_on_rejection(self):
        with patch.object(community_service.config_repository, 'get_config', AsyncMock(return_value=None)), \
             patch.object(community_service.community_repository, 'create_post', AsyncMock()) as insert:
            for content in ('赌。博', '刷单返利', 123, None, '  ', '字'*1001):
                with self.subTest(content=content), self.assertRaises(ApiError):
                    await community_service.create_post(None, current_user={'id': 1}, body={'content':content})
            insert.assert_not_awaited()
