# 护老智交后端

后端使用 Python、FastAPI 和 schema 10 JSON 存储。产品接口和业务日期规则见 [接口交接](backend/PRODUCT_API_2026-11-02.md) 和 [机构业务时间约定](backend/BUSINESS_TIME_CONTRACT.md)。

在 `backend/` 安装 `requirements.txt` 中的依赖后运行 `python -m pytest -q`。看板和交班回归使用临时数据，真实模型测试需单独配置。

部署流程见 [部署说明](backend/deploy/README.md)。
