# Traditional Eatery Compass v3_10

本版更新内容：
1. 地图页「尝鲜有礼 / Hidden Gems」排序加入偏好菜系软加权：
   HiddenGemsScore = ExploreScore + 0.35 × CuisinePreferenceBonus
   - 偏好菜系会让结果更贴近用户口味
   - 地图页硬筛选菜系仍然是严格过滤
2. 按《数据修正.xlsx》更新了店铺数据：
   - 删除指定店铺
   - 修正评论数、评分、价格
   - 替换指定店铺评论文本
   - AI 评论摘要会随新评论自动变化
   - 对无评论店铺改为显示“未提供 / Not available”
3. 主题色改为更偏暖黄、接近餐饮平台的食欲型配色
4. 保留 demo.html 演示入口：
   - 打开 demo.html 会清空偏好并自动弹出选择偏好窗口

使用方法：
- 普通打开：index.html
- 汇报演示：demo.html
- 如浏览器限制本地地图加载，可双击 start_local_server.bat 后再访问
